import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { resetRateLimits } from "@/lib/rateLimit";
import { POST as assist } from "@/app/api/assist/route";
import { POST as speech } from "@/app/api/speech/route";
import { POST as scan } from "@/app/api/scan/route";
import { GET as status } from "@/app/api/status/route";

function post(url: string, body: unknown, ip = "1.1.1.1") {
  return new NextRequest(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  resetRateLimits();
  vi.unstubAllEnvs();
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("SARVAM_API_KEY", "");
});

describe("works with no keys", () => {
  it("status reports demo mode", async () => {
    const res = await status(new NextRequest("http://localhost/api/status", { headers: { "x-forwarded-for": "2.2.2.2" } }));
    const json = await res.json();
    expect(json.demoMode).toBe(true);
    expect(json.hasGemini).toBe(false);
  });

  it("extracts with local rules", async () => {
    const res = await assist(post("/api/assist", { action: "extract", lang: "kn", fieldType: "number", transcript: "ನನಗೆ ಅರವತ್ತೈದು ವರ್ಷ" }));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.demoMode).toBe(true);
    expect(json.extractedValue).toBe("65");
  });

  it("explain falls back without error", async () => {
    const res = await assist(post("/api/assist", { action: "explain", lang: "hi", label: "Age" }));
    expect((await res.json()).demoMode).toBe(true);
  });

  it("speech returns demo mode", async () => {
    const res = await speech(post("/api/speech", { action: "tts", text: "hello", lang: "kn-IN" }));
    expect((await res.json()).demoMode).toBe(true);
  });
});

describe("private data never reaches AI routes", () => {
  it("blocks sensitive fields", async () => {
    const res = await assist(post("/api/assist", { action: "extract", sensitive: true, transcript: "x" }));
    expect(res.status).toBe(400);
  });
  it("blocks Aadhaar-like text in the transcript, question or hint", async () => {
    for (const body of [
      { action: "extract", transcript: "my aadhaar is 1234 5678 9012" },
      { action: "extract", transcript: "name", question: "1234 5678 9012" },
      { action: "explain", hint: "123456789012" },
      { action: "extract", transcript: "१२३४५६७८९०१२" },
    ]) {
      const res = await assist(post("/api/assist", body));
      expect(res.status).toBe(400);
    }
  });
  it("blocks private text on the speech route", async () => {
    const res = await speech(post("/api/speech", { action: "tts", text: "otp 482913" }));
    expect(res.status).toBe(400);
    const res2 = await speech(post("/api/speech", { action: "tts", text: "hello", sensitive: true }));
    expect(res2.status).toBe(400);
  });
  it("does not call Gemini for private input even when a key exists", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await assist(post("/api/assist", { action: "extract", transcript: "account 123456789012" }));
    expect(res.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
  it("throws away a model reply that looks like a private number", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ value: "123456789012", confidence: "high" }) }] } }] }),
        { status: 200 }
      )
    );
    const res = await assist(post("/api/assist", { action: "extract", fieldType: "text", transcript: "my name" }));
    const json = await res.json();
    expect(json.extractedValue).not.toBe("123456789012");
    fetchSpy.mockRestore();
  });
});

describe("photo of a blank form", () => {
  const image = "A".repeat(400);

  it("needs the blank-form confirmation", async () => {
    const res = await scan(post("/api/scan", { image, mimeType: "image/jpeg", lang: "en" }));
    expect(res.status).toBe(400);
  });

  it("rejects bad images", async () => {
    const res = await scan(post("/api/scan", { image: "short", mimeType: "image/jpeg", confirmedBlank: true }));
    expect(res.status).toBe(400);
    const res2 = await scan(post("/api/scan", { image, mimeType: "application/pdf", confirmedBlank: true }));
    expect(res2.status).toBe(400);
  });

  it("returns a clearly labelled demo result with no key, without calling Gemini", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await scan(post("/api/scan", { image, mimeType: "image/jpeg", lang: "ta", confirmedBlank: true }));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.demo).toBe(true);
    expect(json.notice).toMatch(/DEMO RESULT/);
    expect(json.form.scanDemo).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("reads the photo with Gemini when a key exists and makes private boxes private", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const reply = { fields: [
      { label: "Name", labelEn: "Name", question: "பெயர்?", questionEn: "Name?", type: "text", required: true },
      { label: "Aadhaar No", labelEn: "Aadhaar No", question: "ஆதார்?", type: "text" },
    ] };
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }] }), { status: 200 })
    );
    const res = await scan(post("/api/scan", { image, mimeType: "image/jpeg", lang: "ta", confirmedBlank: true }));
    const json = await res.json();
    expect(json.demo).toBe(false);
    expect(json.form.fields[1].sensitive).toBe(true);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).not.toContain("key=");
    expect((init as RequestInit).headers).toMatchObject({ "x-goog-api-key": "test-key" });
    fetchSpy.mockRestore();
  });
});

describe("rate limiting", () => {
  it("returns 429 with Retry-After once the limit is passed", async () => {
    let last: Response | undefined;
    for (let i = 0; i < 7; i++) {
      last = await scan(post("/api/scan", { image: "x", mimeType: "image/jpeg", confirmedBlank: true }, "9.9.9.9"));
    }
    expect(last!.status).toBe(429);
    expect(Number(last!.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
    // another visitor is not affected
    const other = await scan(post("/api/scan", { image: "x", mimeType: "image/jpeg", confirmedBlank: true }, "8.8.8.8"));
    expect(other.status).not.toBe(429);
  });

  it("limits assist, speech and status too", async () => {
    let a: Response | undefined;
    for (let i = 0; i < 31; i++) a = await assist(post("/api/assist", { action: "explain" }, "7.7.7.7"));
    expect(a!.status).toBe(429);
    let s: Response | undefined;
    for (let i = 0; i < 31; i++) s = await speech(post("/api/speech", { action: "tts", text: "hi" }, "6.6.6.6"));
    expect(s!.status).toBe(429);
    let st: Response | undefined;
    for (let i = 0; i < 61; i++) st = await status(new NextRequest("http://localhost/api/status", { headers: { "x-forwarded-for": "5.5.5.5" } }));
    expect(st!.status).toBe(429);
  });
});

describe("server speech-to-text", () => {
  function audio(extra: Record<string, string>) {
    const form = new FormData();
    form.append("file", new Blob(["RIFFxxxx"], { type: "audio/wav" }), "s.wav");
    for (const [k, v] of Object.entries(extra)) form.append(k, v);
    return new NextRequest("http://localhost/api/speech", {
      method: "POST",
      headers: { "x-forwarded-for": "4.4.4.4" },
      body: form,
    });
  }

  it("never accepts audio for a private field or without an explicit 'not private' flag", async () => {
    vi.stubEnv("SARVAM_API_KEY", "k");
    const spy = vi.spyOn(globalThis, "fetch");
    expect((await speech(audio({ sensitive: "true" }))).status).toBe(400);
    expect((await speech(audio({}))).status).toBe(400);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("does nothing without a Sarvam key", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    const json = await (await speech(audio({ sensitive: "false", lang: "kn-IN" }))).json();
    expect(json.demoMode).toBe(true);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("returns the transcript with a key, and blocks transcripts that look private", async () => {
    vi.stubEnv("SARVAM_API_KEY", "k");
    const spy = vi.spyOn(globalThis, "fetch");
    spy.mockResolvedValueOnce(new Response(JSON.stringify({ transcript: "ರಾಮಯ್ಯ" }), { status: 200 }));
    const ok = await (await speech(audio({ sensitive: "false", lang: "kn-IN" }))).json();
    expect(ok.transcript).toBe("ರಾಮಯ್ಯ");
    spy.mockResolvedValueOnce(new Response(JSON.stringify({ transcript: "123456789012" }), { status: 200 }));
    const blocked = await speech(audio({ sensitive: "false", lang: "kn-IN" }));
    expect(blocked.status).toBe(400);
    spy.mockRestore();
  });
});

describe("status", () => {
  it("is never cached and follows the current environment", async () => {
    const get = () => status(new NextRequest("http://localhost/api/status", { headers: { "x-forwarded-for": "3.3.3.3" } }));
    let res = await get();
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect((await res.json()).hasGemini).toBe(false);
    vi.stubEnv("GEMINI_API_KEY", "abc");
    vi.stubEnv("SARVAM_API_KEY", "def");
    res = await get();
    const json = await res.json();
    expect(json).toMatchObject({ demoMode: false, hasGemini: true, hasSarvam: true });
  });
});
