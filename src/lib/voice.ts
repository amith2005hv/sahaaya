import { containsSensitivePII } from "@/lib/privacy";
import type { Language } from "@/types/form";
import { getLanguageMeta } from "@/lib/lang";

export type VoiceLangCode = string;

export type SpeechErrorReason =
  | "unsupported"
  | "denied"
  | "silence"
  | "audio-capture"
  | "network"
  | "unknown"
  /** Voice cannot work in this browser and no safe fallback exists: use Chrome or type. */
  | "use-chrome"
  | "rate-limited";

export type SpeakSource = "browser" | "sarvam-cache" | "sarvam-live" | "none";

let currentAudio: HTMLAudioElement | null = null;
let activeSpeakSession = 0;

// Client-side in-memory TTS audio cache (non-sensitive question text only)
const MAX_CLIENT_AUDIO_CACHE = 40;
const clientAudioCache = new Map<string, string>();

function setClientCachedAudio(key: string, dataUri: string) {
  if (clientAudioCache.size >= MAX_CLIENT_AUDIO_CACHE) {
    const oldestKey = clientAudioCache.keys().next().value;
    if (oldestKey) {
      clientAudioCache.delete(oldestKey);
    }
  }
  clientAudioCache.set(key, dataUri);
}

export function stopAllSpeech() {
  activeSpeakSession += 1;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
}

async function getBrowserVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }

  const immediate = window.speechSynthesis.getVoices();
  if (immediate.length > 0) {
    return immediate;
  }

  // Some browsers populate voices asynchronously after voiceschanged
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
      resolve(window.speechSynthesis.getVoices());
    };
    const onVoices = () => finish();
    window.speechSynthesis.addEventListener("voiceschanged", onVoices);
    setTimeout(finish, 300);
  });
}

export function findVoiceForLang(
  voices: SpeechSynthesisVoice[],
  targetLang: VoiceLangCode
): SpeechSynthesisVoice | undefined {
  const prefix = targetLang.split("-")[0].toLowerCase();
  return (
    voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix))
  );
}

export async function speakQuestion(options: {
  text: string;
  lang: Language;
  rate?: number;
  hasSarvam: boolean;
  sensitive: boolean;
  onStart?: (source: SpeakSource) => void;
  onEnd?: () => void;
  onNoVoice?: () => void;
}): Promise<SpeakSource> {
  const {
    text,
    lang,
    rate = 0.95,
    hasSarvam,
    sensitive,
    onStart,
    onEnd,
    onNoVoice,
  } = options;

  stopAllSpeech();
  const sessionId = activeSpeakSession;

  if (!text.trim()) {
    onEnd?.();
    return "none";
  }

  const meta = getLanguageMeta(lang);
  const targetLang: VoiceLangCode = meta.tts;
  const voices = await getBrowserVoices();
  if (sessionId !== activeSpeakSession) return "none";

  const matchedVoice = findVoiceForLang(voices, targetLang);
  const hasTargetVoice = Boolean(matchedVoice);

  // Rule: use the browser voice first; if the browser has no voice for this language and a
  // Sarvam key is set on the server, use Sarvam text-to-speech through /api/speech.
  const shouldUseSarvamFallback =
    meta.sarvamTts &&
    !hasTargetVoice &&
    hasSarvam &&
    !sensitive &&
    !containsSensitivePII(text);

  if (shouldUseSarvamFallback) {
    const cacheKey = `${targetLang}|${text.trim()}`;
    const cachedUri = clientAudioCache.get(cacheKey);

    if (cachedUri) {
      const played = await playDataAudio(cachedUri, rate, sessionId, () =>
        onStart?.("sarvam-cache")
      );
      if (sessionId === activeSpeakSession) {
        onEnd?.();
      }
      if (played) return "sarvam-cache";
    } else {
      try {
        const res = await fetch("/api/speech", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "tts",
            text: text.trim(),
            lang: targetLang,
            pace: 1.0,
            sensitive: false,
          }),
        });

        if (sessionId !== activeSpeakSession) return "none";

        if (res.ok) {
          const data = (await res.json()) as {
            demoMode?: boolean;
            cached?: boolean;
            audioBase64?: string;
          };
          if (!data.demoMode && data.audioBase64) {
            const dataUri = `data:audio/wav;base64,${data.audioBase64}`;
            setClientCachedAudio(cacheKey, dataUri);
            const played = await playDataAudio(dataUri, rate, sessionId, () =>
              onStart?.(data.cached ? "sarvam-cache" : "sarvam-live")
            );
            if (sessionId === activeSpeakSession) {
              onEnd?.();
            }
            if (played) {
              return data.cached ? "sarvam-cache" : "sarvam-live";
            }
          }
        }
      } catch {
        // Fall through to browser speechSynthesis fallback
      }
    }
  }

  if (!hasTargetVoice) {
    onNoVoice?.();
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    onStart?.("browser");
    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLang;
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
      utterance.rate = rate;

      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        if (sessionId === activeSpeakSession) {
          onEnd?.();
        }
        resolve("browser");
      };

      utterance.onend = done;
      utterance.onerror = done;
      window.speechSynthesis.speak(utterance);

      // Safety timer in case a browser lacks a voice and fails silently without firing onend
      setTimeout(() => {
        if (!finished && !window.speechSynthesis.speaking) {
          done();
        }
      }, 1500);
    });
  }

  onEnd?.();
  return "none";
}

function playDataAudio(
  dataUri: string,
  rate: number,
  sessionId: number,
  onStarted: () => void
): Promise<boolean> {
  return new Promise((resolve) => {
    if (sessionId !== activeSpeakSession) {
      resolve(false);
      return;
    }

    const audio = new Audio(dataUri);
    audio.playbackRate = rate;
    currentAudio = audio;

    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      resolve(true);
    };
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null;
      resolve(false);
    };

    onStarted();
    audio.play().catch(() => {
      if (currentAudio === audio) currentAudio = null;
      resolve(false);
    });
  });
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal?: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export function isBrowserSpeechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

export function startBrowserSpeechRecognition(options: {
  voiceLang: VoiceLangCode;
  onTranscript: (text: string) => void;
  onError: (reason: SpeechErrorReason) => void;
  onEnd: () => void;
}): (() => void) | null {
  if (typeof window === "undefined") {
    options.onError("unsupported");
    return null;
  }

  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

  if (!RecognitionCtor) {
    options.onError("unsupported");
    return null;
  }

  const recognition = new RecognitionCtor();
  recognition.lang = options.voiceLang;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  let gotTranscript = false;
  let hadError = false;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
    if (transcript) {
      gotTranscript = true;
      options.onTranscript(transcript);
    }
  };

  recognition.onerror = (event) => {
    hadError = true;
    const err = event?.error ?? "unknown";
    if (err === "not-allowed" || err === "service-not-allowed") {
      options.onError("denied");
    } else if (err === "no-speech") {
      options.onError("silence");
    } else if (err === "audio-capture") {
      options.onError("audio-capture");
    } else if (err === "network") {
      options.onError("network");
    } else if (err === "aborted") {
      // User cancelled manually — no error banner needed
    } else {
      options.onError("unknown");
    }
  };

  recognition.onend = () => {
    if (!gotTranscript && !hadError) {
      options.onError("silence");
    }
    options.onEnd();
  };

  try {
    recognition.start();
    return () => {
      try {
        hadError = true;
        recognition.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    };
  } catch {
    options.onError("unknown");
    return null;
  }
}
