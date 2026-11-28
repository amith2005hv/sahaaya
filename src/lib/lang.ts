import type { LText, Language } from "@/types/form";

export interface LanguageMeta {
  code: Language;
  native: string;
  english: string;
  /** Code given to the browser's speech recognition. */
  stt: string;
  /** Code used to pick a browser voice / Sarvam voice. */
  tts: string;
  /** Sarvam text-to-speech supports this code. */
  sarvamTts: boolean;
  /** Language whose text is used when this one is missing. */
  fallback?: Language;
  /** True when no native speaker has checked the wording yet. */
  draft: boolean;
  /** True when the speech engine uses a neighbouring language. */
  voiceBorrowed?: Language;
}

export const LANGUAGES: LanguageMeta[] = [
  { code: "kn", native: "ಕನ್ನಡ", english: "Kannada", stt: "kn-IN", tts: "kn-IN", sarvamTts: true, draft: false },
  { code: "en", native: "English", english: "English", stt: "en-IN", tts: "en-IN", sarvamTts: true, draft: false },
  { code: "hi", native: "हिन्दी", english: "Hindi", stt: "hi-IN", tts: "hi-IN", sarvamTts: true, draft: true },
  { code: "te", native: "తెలుగు", english: "Telugu", stt: "te-IN", tts: "te-IN", sarvamTts: true, draft: true },
  { code: "ta", native: "தமிழ்", english: "Tamil", stt: "ta-IN", tts: "ta-IN", sarvamTts: true, draft: true },
  { code: "ml", native: "മലയാളം", english: "Malayalam", stt: "ml-IN", tts: "ml-IN", sarvamTts: true, draft: true },
  { code: "tcy", native: "ತುಳು", english: "Tulu", stt: "kn-IN", tts: "kn-IN", sarvamTts: true, fallback: "kn", draft: true, voiceBorrowed: "kn" },
  { code: "bho", native: "भोजपुरी", english: "Bhojpuri", stt: "hi-IN", tts: "hi-IN", sarvamTts: true, fallback: "hi", draft: true, voiceBorrowed: "hi" },
];

export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code);

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGE_CODES as string[]).includes(value);
}

export function getLanguageMeta(lang: Language): LanguageMeta {
  return LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[1];
}

/** Pick the text for a language, falling back to a close language and then English. */
export function tx(text: LText | undefined, lang: Language): string {
  if (!text) return "";
  const meta = getLanguageMeta(lang);
  return (
    text[lang] ??
    (meta.fallback ? text[meta.fallback] : undefined) ??
    text.en
  );
}
