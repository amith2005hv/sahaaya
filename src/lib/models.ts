/**
 * Model names. Every one can be overridden with an environment variable, so a
 * renamed or retired model never needs a code change.
 *
 * Checked 28 Nov 2026 against search-engine copies of the vendors' docs only —
 * the official pages could not be opened from the build environment. Confirm
 * these on the live pages before launch:
 *   Gemini: https://ai.google.dev/gemini-api/docs/models
 *   Sarvam: https://docs.sarvam.ai
 */
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_SARVAM_TTS_MODEL = "bulbul:v3";
export const DEFAULT_SARVAM_TTS_SPEAKER = "shubh";
export const DEFAULT_SARVAM_STT_MODEL = "saarika:v2.5";

function env(name: string): string {
  return process.env[name]?.trim() ?? "";
}

export const geminiModel = () => env("GEMINI_MODEL") || DEFAULT_GEMINI_MODEL;
export const geminiApiKey = () => env("GEMINI_API_KEY");
export const sarvamApiKey = () => env("SARVAM_API_KEY");
export const sarvamTtsModel = () => env("SARVAM_TTS_MODEL") || DEFAULT_SARVAM_TTS_MODEL;
export const sarvamTtsSpeaker = () => env("SARVAM_TTS_SPEAKER") || DEFAULT_SARVAM_TTS_SPEAKER;
export const sarvamSttModel = () => env("SARVAM_STT_MODEL") || DEFAULT_SARVAM_STT_MODEL;
