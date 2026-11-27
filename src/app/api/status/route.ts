import { NextResponse } from "next/server";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export async function GET() {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasSarvam = Boolean(process.env.SARVAM_API_KEY?.trim());
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  return NextResponse.json({
    demoMode: !hasGemini,
    hasGemini,
    hasSarvam,
    model,
  });
}
