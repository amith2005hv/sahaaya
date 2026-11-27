import { NextRequest, NextResponse } from "next/server";
import {
  explainFieldWithSimpleRules,
  extractFieldWithSimpleRules,
} from "@/lib/localExtract";
import { containsSensitivePII } from "@/lib/privacy";
import type { SelectOption } from "@/types/form";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

interface AssistRequestBody {
  action?: "extract" | "explain";
  fieldId?: string;
  englishLabel?: string;
  kannadaQuestion?: string;
  plainKannadaExplanation?: string;
  validationMessageKn?: string;
  validationMessageEn?: string;
  sampleValue?: string;
  fieldType?: string;
  sensitive?: boolean;
  transcript?: string;
  options?: SelectOption[];
}

export async function POST(request: NextRequest) {
  let body: AssistRequestBody;
  try {
    body = (await request.json()) as AssistRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const action = body.action === "explain" ? "explain" : "extract";
  const transcript = (body.transcript ?? "").trim();

  // Hard privacy gate: sensitive field values are NEVER processed by AI.
  if (action === "extract" && body.sensitive) {
    return NextResponse.json(
      {
        error:
          "Blocked: Aadhaar, bank account numbers, and OTPs are never sent to AI.",
      },
      { status: 400 }
    );
  }

  if (containsSensitivePII(transcript)) {
    return NextResponse.json(
      {
        error:
          "Blocked: Detected Aadhaar, bank account, or OTP digits. Never sent to AI.",
      },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  // Handle "What does this mean?"
  if (action === "explain") {
    if (!apiKey) {
      const local = explainFieldWithSimpleRules(body);
      return NextResponse.json({
        demoMode: true,
        model,
        ...local,
      });
    }

    try {
      const prompt = [
        "Explain a form question to Ramaiah, a 65-year-old Kannada-speaking farmer who cannot read English.",
        "Use very warm, simple everyday rural Kannada and short simple English.",
        `Field: ${body.englishLabel ?? body.fieldId ?? "field"}`,
        `Kannada question: ${body.kannadaQuestion ?? ""}`,
        `Hint: ${body.plainKannadaExplanation ?? ""}`,
        "Never ask the user to read out Aadhaar, bank account, or OTP aloud to AI.",
        "Return strict JSON only.",
      ].join("\n");

      const geminiRes = await callGeminiJson<{
        explanationKn?: string;
        explanationEn?: string;
      }>({
        apiKey,
        model,
        prompt,
        schema: {
          type: "OBJECT",
          properties: {
            explanationKn: { type: "STRING" },
            explanationEn: { type: "STRING" },
          },
          required: ["explanationKn", "explanationEn"],
        },
      });

      if (geminiRes?.explanationKn && geminiRes?.explanationEn) {
        return NextResponse.json({
          demoMode: false,
          model,
          explanationKn: geminiRes.explanationKn.trim(),
          explanationEn: geminiRes.explanationEn.trim(),
        });
      }
    } catch {
      // Fall back safely to simple rules
    }

    const fallback = explainFieldWithSimpleRules(body);
    return NextResponse.json({
      demoMode: true,
      model,
      ...fallback,
    });
  }

  // Handle speech -> strict JSON field extraction
  if (!transcript) {
    return NextResponse.json(
      { error: "Empty transcript." },
      { status: 400 }
    );
  }

  if (!apiKey) {
    const local = extractFieldWithSimpleRules(transcript, body);
    return NextResponse.json({
      demoMode: true,
      model,
      extractedValue: local.value,
      confidence: local.confidence,
      noteKn: local.noteKn,
      noteEn: local.noteEn,
    });
  }

  try {
    const optionHint = body.options?.length
      ? `Allowed option values: ${body.options
          .map((o) => `${o.value} (${o.labelEn} / ${o.labelKn})`)
          .join(", ")}. Set "value" to ONLY the matching option value.`
      : "Extract ONLY the clean form field value (convert Kannada spoken number words like ಅರವತ್ತೈದು into digits like 65).";

    const prompt = [
      "You convert natural or rural dialect Kannada/English speech into a structured form field value.",
      `Field: ${body.englishLabel ?? body.fieldId ?? "field"} (type: ${body.fieldType ?? "text"}).`,
      optionHint,
      `Spoken transcript: "${transcript}"`,
      "Return strict JSON matching the schema.",
    ].join("\n");

    const parsed = await callGeminiJson<{
      value?: string;
      confidence?: "high" | "medium" | "low";
      noteKn?: string;
      noteEn?: string;
    }>({
      apiKey,
      model,
      prompt,
      schema: {
        type: "OBJECT",
        properties: {
          value: { type: "STRING" },
          confidence: { type: "STRING", enum: ["high", "medium", "low"] },
          noteKn: { type: "STRING" },
          noteEn: { type: "STRING" },
        },
        required: ["value", "confidence", "noteKn", "noteEn"],
      },
    });

    if (parsed && parsed.value !== undefined) {
      return NextResponse.json({
        demoMode: false,
        model,
        extractedValue: parsed.value.trim(),
        confidence: parsed.confidence ?? "medium",
        noteKn: parsed.noteKn ?? "ಧ್ವನಿಯಿಂದ ಉತ್ತರವನ್ನು ತೆಗೆದುಕೊಳ್ಳಲಾಗಿದೆ.",
        noteEn: parsed.noteEn ?? "Extracted value from speech.",
      });
    }
  } catch {
    // Fall back safely to local simple rules
  }

  const localFallback = extractFieldWithSimpleRules(transcript, body);
  return NextResponse.json({
    demoMode: true,
    model,
    extractedValue: localFallback.value,
    confidence: localFallback.confidence,
    noteKn: localFallback.noteKn,
    noteEn: localFallback.noteEn,
  });
}

async function callGeminiJson<T>(options: {
  apiKey: string;
  model: string;
  prompt: string;
  schema: Record<string, unknown>;
}): Promise<T | null> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      options.model
    )}:generateContent?key=${encodeURIComponent(options.apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: options.prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: options.schema,
        },
      }),
    }
  );

  if (!response.ok) return null;

  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;

  return JSON.parse(rawText) as T;
}
