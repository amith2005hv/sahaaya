import { blobToWav16k } from "@/lib/wav";
import { startRecording } from "@/lib/recorder";
import {
  startBrowserSpeechRecognition,
  type SpeechErrorReason,
} from "@/lib/voice";

export type ListenPhase = "browser" | "recording" | "sending";

export interface ListenDeps {
  browser: typeof startBrowserSpeechRecognition;
  record: typeof startRecording;
  /** Sends a WAV clip to the server; resolves with the text or a reason it failed. */
  transcribe: (clip: Blob, languageCode: string) => Promise<
    { ok: true; transcript: string } | { ok: false; reason: SpeechErrorReason }
  >;
  toWav: (clip: Blob) => Promise<Blob>;
}

async function defaultTranscribe(clip: Blob, languageCode: string) {
  try {
    const form = new FormData();
    form.append("file", clip, "speech.wav");
    form.append("lang", languageCode);
    form.append("sensitive", "false");
    const res = await fetch("/api/speech", { method: "POST", body: form });
    if (res.status === 429) return { ok: false as const, reason: "rate-limited" as const };
    if (!res.ok) return { ok: false as const, reason: "use-chrome" as const };
    const data = (await res.json()) as { demoMode?: boolean; transcript?: string };
    if (data.demoMode || !data.transcript) return { ok: false as const, reason: "use-chrome" as const };
    return { ok: true as const, transcript: data.transcript };
  } catch {
    return { ok: false as const, reason: "use-chrome" as const };
  }
}

const DEFAULT_DEPS: ListenDeps = {
  browser: startBrowserSpeechRecognition,
  record: startRecording,
  transcribe: defaultTranscribe,
  toWav: blobToWav16k,
};

/**
 * Listens once. Uses the browser's speech recognition first. If that fails because it is
 * missing or blocked (for example "network" in Brave), it records audio and sends it to the
 * server's Sarvam speech-to-text — but ONLY when `allowServer` is true. Callers must pass
 * false for private fields (Aadhaar, bank number, OTP) and when no Sarvam key exists; then a
 * failure ends with the "use-chrome" reason ("please use Chrome or type").
 */
export function listenWithFallback(
  options: {
    browserLang: string;
    allowServer: boolean;
    onPhase: (phase: ListenPhase | null) => void;
    onTranscript: (text: string, source: "browser" | "server") => void;
    onError: (reason: SpeechErrorReason) => void;
  },
  deps: ListenDeps = DEFAULT_DEPS
): () => void {
  let phase: ListenPhase | null = "browser";
  let stopBrowser: (() => void) | null = null;
  let recording: { stop: () => void } | null = null;
  let cancelled = false;
  let handled = false;

  const setPhase = (p: ListenPhase | null) => {
    phase = p;
    options.onPhase(p);
  };

  const fail = (reason: SpeechErrorReason) => {
    if (cancelled || handled) return;
    handled = true;
    setPhase(null);
    options.onError(reason);
  };

  const recordForServer = () => {
    setPhase("recording");
    recording = deps.record({
      maxMs: 8000,
      onCancel: () => {
        if (!cancelled) setPhase(null);
      },
      onError: (r) => fail(r === "denied" ? "denied" : r === "capture" ? "audio-capture" : "use-chrome"),
      onDone: async (clip) => {
        if (cancelled) return;
        setPhase("sending");
        try {
          const wav = await deps.toWav(clip);
          const result = await deps.transcribe(wav, options.browserLang);
          if (cancelled) return;
          if (result.ok) {
            handled = true;
            setPhase(null);
            options.onTranscript(result.transcript, "server");
          } else {
            fail(result.reason);
          }
        } catch {
          fail("use-chrome");
        }
      },
    });
  };

  options.onPhase("browser");
  stopBrowser = deps.browser({
    voiceLang: options.browserLang,
    onTranscript: (text) => {
      if (handled || cancelled) return;
      handled = true;
      setPhase(null);
      options.onTranscript(text, "browser");
    },
    onError: (reason) => {
      if (handled || cancelled) return;
      const recoverable = reason === "network" || reason === "unsupported" || reason === "unknown";
      if (!recoverable) return fail(reason);
      if (!options.allowServer) return fail("use-chrome");
      handled = false;
      recordForServer();
    },
    onEnd: () => undefined,
  });

  return () => {
    if (phase === "recording") {
      recording?.stop(); // the clip recorded so far is still sent
    } else if (phase === "browser") {
      cancelled = true;
      stopBrowser?.();
      setPhase(null);
    } else if (phase === "sending") {
      cancelled = true;
      setPhase(null);
    }
  };
}
