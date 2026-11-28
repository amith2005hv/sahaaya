import { NextRequest, NextResponse } from "next/server";
import { LANGUAGES } from "@/lib/lang";
import {
  sarvamApiKey,
  sarvamSttModel,
  sarvamTtsModel,
  sarvamTtsSpeaker,
} from "@/lib/models";
import { containsSensitivePII } from "@/lib/privacy";
import { RATE_LIMITS, rateLimitResponse } from "@/lib/rateLimit";

const MAX_TEXT = 450;
const MAX_AUDIO_BYTES = 2_000_000;
const MAX_SERVER_AUDIO_CACHE = 50;
const ttsAudioCache = new Map<string, string>();

const SARVAM_CODES = new Set(
  LANGUAGES.filter((l) => l.sarvamTts).map((l) => l.tts)
);

function setCachedAudio(key: string, audioBase64: string) {
  if (ttsAudioCache.size >= MAX_SERVER_AUDIO_CACHE) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (oldestKey) ttsAudioCache.delete(oldestKey);
  }
  ttsAudioCache.set(key, audioBase64);
}

export async function POST(request: NextRequest) {
  const limited = rateLimitResponse(request, RATE_LIMITS.speech);
  if (limited) return limited;

  const sarvamKey = sarvamApiKey();
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    let body: { action?: string; text?: string; lang?: string; pace?: number; sensitive?: boolean };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const text = (body.text ?? "").trim();
    if (body.sensitive || containsSensitivePII(text)) {
      return NextResponse.json(
        { error: "Blocked: Sensitive numbers cannot be sent to speech servers." },
        { status: 400 }
      );
    }

    if (!sarvamKey) return NextResponse.json({ demoMode: true });

    if (body.action === "tts" && text) {
      const targetLang = SARVAM_CODES.has(body.lang ?? "") ? (body.lang as string) : "en-IN";
      const pace =
        typeof body.pace === "number" && body.pace >= 0.5 && body.pace <= 1.5
          ? Number(body.pace.toFixed(2))
          : 1.0;
      const model = sarvamTtsModel();
      const speaker = sarvamTtsSpeaker();
      const sliced = text.slice(0, MAX_TEXT);
      const cacheKey = `${model}|${speaker}|${targetLang}|${pace}|${sliced}`;

      const cached = ttsAudioCache.get(cacheKey);
      if (cached) {
        return NextResponse.json({ demoMode: false, cached: true, audioBase64: cached });
      }

      try {
        // bulbul:v2 took an "inputs" list; newer models take a single "text".
        const payload =
          model.startsWith("bulbul:v2")
            ? { inputs: [sliced], target_language_code: targetLang, speaker, pace, model }
            : { text: sliced, target_language_code: targetLang, speaker, pace, model };
        const res = await fetch("https://api.sarvam.ai/text-to-speech", {
          method: "POST",
          headers: { "Content-Type": "application/json", "api-subscription-key": sarvamKey },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(20_000),
        });
        if (!res.ok) return NextResponse.json({ demoMode: true });

        const data = (await res.json()) as { audios?: string[] };
        if (data.audios?.[0]) {
          setCachedAudio(cacheKey, data.audios[0]);
          return NextResponse.json({ demoMode: false, cached: false, audioBase64: data.audios[0] });
        }
      } catch {
        return NextResponse.json({ demoMode: true });
      }
    }
    return NextResponse.json({ demoMode: true });
  }

  // Multipart audio upload for Sarvam speech-to-text
  if (!sarvamKey) return NextResponse.json({ demoMode: true });

  try {
    const formData = await request.formData();
    // Audio is only accepted when the caller says, explicitly, that it is NOT a private field.
    if (formData.get("sensitive") !== "false") {
      return NextResponse.json(
        { error: "Blocked: Sensitive fields cannot use voice servers." },
        { status: 400 }
      );
    }
    const audioFile = formData.get("file");
    if (!audioFile || typeof audioFile === "string") {
      return NextResponse.json({ error: "No audio provided." }, { status: 400 });
    }
    if (audioFile.size > MAX_AUDIO_BYTES) {
      return NextResponse.json({ error: "Audio too large." }, { status: 413 });
    }
    const langRaw = formData.get("lang");
    const langCode = typeof langRaw === "string" && SARVAM_CODES.has(langRaw) ? langRaw : "kn-IN";

    const forward = new FormData();
    forward.append("file", audioFile);
    forward.append("language_code", langCode);
    forward.append("model", sarvamSttModel());

    const res = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: { "api-subscription-key": sarvamKey },
      body: forward,
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) return NextResponse.json({ demoMode: true });

    const data = (await res.json()) as { transcript?: string };
    const transcript = (data.transcript ?? "").trim();
    if (containsSensitivePII(transcript)) {
      return NextResponse.json(
        { error: "Detected Aadhaar/bank/OTP digits in speech. Please type those on this device." },
        { status: 400 }
      );
    }
    return NextResponse.json({ demoMode: false, transcript });
  } catch {
    return NextResponse.json({ demoMode: true });
  }
}
