import { NextRequest, NextResponse } from "next/server";
import { geminiApiKey, geminiModel, sarvamApiKey } from "@/lib/models";
import { RATE_LIMITS, rateLimitResponse } from "@/lib/rateLimit";

export async function GET(request: NextRequest) {
  const limited = rateLimitResponse(request, RATE_LIMITS.status);
  if (limited) return limited;

  const hasGemini = Boolean(geminiApiKey());
  const hasSarvam = Boolean(sarvamApiKey());
  return NextResponse.json(
    {
      demoMode: !hasGemini,
      hasGemini,
      hasSarvam,
      model: geminiModel(),
    },
    // Never cache: the answer must follow the server's current environment.
    { headers: { "Cache-Control": "no-store" } }
  );
}
