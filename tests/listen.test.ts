import { describe, expect, it, vi } from "vitest";
import { listenWithFallback, type ListenDeps } from "@/lib/listen";
import { encodeWav } from "@/lib/wav";
import type { SpeechErrorReason } from "@/lib/voice";

/** Fake browser recogniser that fails with the given reason (or succeeds with text). */
function makeDeps(opts: { browserFails?: SpeechErrorReason; text?: string; serverText?: string | null }) {
  const record = vi.fn((o: Parameters<ListenDeps["record"]>[0]) => {
    queueMicrotask(() => o.onDone(new Blob(["x"])));
    return { stop: () => undefined };
  });
  const transcribe = vi.fn(async () =>
    opts.serverText
      ? ({ ok: true, transcript: opts.serverText } as const)
      : ({ ok: false, reason: "use-chrome" } as const)
  );
  const deps: ListenDeps = {
    browser: ((o: Parameters<ListenDeps["browser"]>[0]) => {
      if (opts.browserFails) o.onError(opts.browserFails);
      else o.onTranscript(opts.text ?? "hello");
      return () => undefined;
    }) as ListenDeps["browser"],
    record: record as unknown as ListenDeps["record"],
    transcribe,
    toWav: async (b) => b,
  };
  return { deps, record, transcribe };
}

function run(allowServer: boolean, deps: ListenDeps) {
  return new Promise<{ transcript?: string; source?: string; error?: SpeechErrorReason }>((resolve) => {
    listenWithFallback(
      {
        browserLang: "kn-IN",
        allowServer,
        onPhase: () => undefined,
        onTranscript: (transcript, source) => resolve({ transcript, source }),
        onError: (error) => resolve({ error }),
      },
      deps
    );
  });
}

describe("voice input fallback", () => {
  it("uses the browser when it works and never touches the server", async () => {
    const { deps, record, transcribe } = makeDeps({ text: "ramaiah" });
    expect(await run(true, deps)).toEqual({ transcript: "ramaiah", source: "browser" });
    expect(record).not.toHaveBeenCalled();
    expect(transcribe).not.toHaveBeenCalled();
  });

  it("falls back to recorded audio on a Brave-style network error when allowed", async () => {
    const { deps, transcribe } = makeDeps({ browserFails: "network", serverText: "ರಾಮಯ್ಯ" });
    expect(await run(true, deps)).toEqual({ transcript: "ರಾಮಯ್ಯ", source: "server" });
    expect(transcribe).toHaveBeenCalledWith(expect.anything(), "kn-IN");
  });

  it("also falls back when the browser has no speech recognition", async () => {
    const { deps } = makeDeps({ browserFails: "unsupported", serverText: "hi" });
    expect((await run(true, deps)).source).toBe("server");
  });

  it("says use Chrome or type, and records nothing, when no server voice is allowed", async () => {
    for (const reason of ["network", "unsupported", "unknown"] as const) {
      const { deps, record, transcribe } = makeDeps({ browserFails: reason });
      expect(await run(false, deps)).toEqual({ error: "use-chrome" });
      expect(record).not.toHaveBeenCalled();
      expect(transcribe).not.toHaveBeenCalled();
    }
  });

  it("does not fall back for denied microphone or silence", async () => {
    for (const reason of ["denied", "silence", "audio-capture"] as const) {
      const { deps, record } = makeDeps({ browserFails: reason });
      expect(await run(true, deps)).toEqual({ error: reason });
      expect(record).not.toHaveBeenCalled();
    }
  });

  it("reports use-chrome when the server cannot transcribe", async () => {
    const { deps } = makeDeps({ browserFails: "network", serverText: null });
    expect(await run(true, deps)).toEqual({ error: "use-chrome" });
  });
});

describe("wav encoder", () => {
  it("writes a valid 16-bit mono header", async () => {
    const blob = encodeWav(new Float32Array([0, 0.5, -0.5, 1]), 16000);
    const buf = new DataView(await blob.arrayBuffer());
    expect(String.fromCharCode(buf.getUint8(0), buf.getUint8(1), buf.getUint8(2), buf.getUint8(3))).toBe("RIFF");
    expect(buf.getUint32(24, true)).toBe(16000);
    expect(buf.getUint16(34, true)).toBe(16);
    expect(blob.size).toBe(44 + 8);
  });
});
