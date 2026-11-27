import { NextRequest, NextResponse } from "next/server";
import { containsSensitivePII } from "@/lib/privacy";

const MAX_SERVER_AUDIO_CACHE = 50;
const ttsAudioCache = new Map<string, string>();

function setCachedAudio(key: string, audioBase64: string) {
  if (ttsAudioCache.size >= MAX_SERVER_AUDIO_CACHE) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (oldestKey) {
      ttsAudioCache.delete(oldestKey);
    }
  }
  ttsAudioCache.set(key, audioBase64);
}

export async function POST(request: NextRequest) {
  const sarvamKey = process.env.SARVAM_API_KEY?.trim();
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    let body: {
      action?: string;
      text?: string;
      lang?: string;
      pace?: number;
      sensitive?: boolean;
    };
    try {
      body = (await request.json()) as {
        action?: string;
        text?: string;
        lang?: string;
        pace?: number;
        sensitive?: boolean;
      };
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const text = (body.text ?? "").trim();

    // Never allow sensitive fields or PII-like digit sequences on speech endpoints
    if (body.sensitive || containsSensitivePII(text)) {
      return NextResponse.json(
        {
          error:
            "Blocked: Sensitive numbers cannot be sent to speech servers.",
        },
        { status: 400 }
      );
    }

    if (!sarvamKey) {
      return NextResponse.json({ demoMode: true });
    }

    if (body.action === "tts" && text) {
      const targetLang = body.lang === "en-IN" ? "en-IN" : "kn-IN";
      const pace =
        typeof body.pace === "number" && body.pace >= 0.5 && body.pace <= 1.5
          ? Number(body.pace.toFixed(2))
          : 1.0;
      const slicedText = text.slice(0, 450);
      const cacheKey = `${targetLang}|${pace}|${slicedText}`;

      const cached = ttsAudioCache.get(cacheKey);
      if (cached) {
        return NextResponse.json({
          demoMode: false,
          cached: true,
          audioBase64: cached,
        });
      }

      try {
        const res = await fetch("https://api.sarvam.ai/text-to-speech", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-subscription-key": sarvamKey,
          },
          body: JSON.stringify({
            inputs: [slicedText],
            target_language_code: targetLang,
            speaker: "anushka",
            pace,
            model: "bulbul:v2",
          }),
        });

        if (!res.ok) {
          return NextResponse.json({ demoMode: true });
        }

        const data = (await res.json()) as { audios?: string[] };
        if (data.audios?.[0]) {
          setCachedAudio(cacheKey, data.audios[0]);
          return NextResponse.json({
            demoMode: false,
            cached: false,
            audioBase64: data.audios[0],
          });
        }
      } catch {
        return NextResponse.json({ demoMode: true });
      }
    }

    return NextResponse.json({ demoMode: true });
  }

  // Multipart audio upload for Sarvam STT
  if (!sarvamKey) {
    return NextResponse.json({ demoMode: true });
  }

  try {
    const formData = await request.formData();
    if (formData.get("sensitive") === "true") {
      return NextResponse.json(
        { error: "Blocked: Sensitive fields cannot use voice servers." },
        { status: 400 }
      );
    }

    const audioFile = formData.get("file");
    if (!audioFile) {
      return NextResponse.json(
        { error: "No audio provided." },
        { status: 400 }
      );
    }

    const forwardData = new FormData();
    forwardData.append("file", audioFile);
    forwardData.append("language_code", "kn-IN");
    forwardData.append("model", "saarika:v2");

    const res = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: {
        "api-subscription-key": sarvamKey,
      },
      body: forwardData,
    });

    if (!res.ok) {
      return NextResponse.json({ demoMode: true });
    }

    const data = (await res.json()) as { transcript?: string };
    const transcript = (data.transcript ?? "").trim();

    if (containsSensitivePII(transcript)) {
      return NextResponse.json(
        {
          error:
            "Detected Aadhaar/bank/OTP digits in speech. Please type those locally.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      demoMode: false,
      transcript,
    });
  } catch {
    return NextResponse.json({ demoMode: true });
  }
}
