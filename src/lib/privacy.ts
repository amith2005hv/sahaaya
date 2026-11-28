import type { FieldType, FormField } from "@/types/form";

/* ------------------------------------------------------------------ */
/* Digit handling shared by the privacy gate and the on-device parser  */
/* ------------------------------------------------------------------ */

const NUMERAL_ZEROS = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];

/** Turn Devanagari, Tamil, Telugu, Kannada, Malayalam (etc.) numerals into 0-9. */
export function normalizeIndicDigits(input: string): string {
  let out = "";
  for (const ch of input) {
    const cp = ch.codePointAt(0) ?? 0;
    let mapped: string | null = null;
    for (const zero of NUMERAL_ZEROS) {
      if (cp >= zero && cp <= zero + 9) {
        mapped = String(cp - zero);
        break;
      }
    }
    out += mapped ?? ch;
  }
  return out;
}

/** Spoken digit words in the supported languages (used only on this device). */
export const DIGIT_WORDS: Record<string, string> = {
  zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5",
  six: "6", seven: "7", eight: "8", nine: "9",
  // Kannada
  ಸೊನ್ನೆ: "0", ಶೂನ್ಯ: "0", ಒಂದು: "1", ಎರಡು: "2", ಮೂರು: "3", ನಾಲ್ಕು: "4",
  ಐದು: "5", ಆರು: "6", ಏಳು: "7", ಎಂಟು: "8", ಒಂಬತ್ತು: "9",
  // Hindi / Bhojpuri
  शून्य: "0", ज़ीरो: "0", जीरो: "0", एक: "1", दो: "2", तीन: "3", चार: "4",
  पाँच: "5", पांच: "5", छह: "6", छः: "6", छे: "6", सात: "7", आठ: "8", नौ: "9",
  // Telugu
  సున్న: "0", ఒకటి: "1", రెండు: "2", మూడు: "3", నాలుగు: "4", ఐదు: "5",
  ఆరు: "6", ఏడు: "7", ఎనిమిది: "8", తొమ్మిది: "9",
  // Tamil
  பூஜ்ஜியம்: "0", ஒன்று: "1", இரண்டு: "2", மூன்று: "3", நான்கு: "4",
  ஐந்து: "5", ஆறு: "6", ஏழு: "7", எட்டு: "8", ஒன்பது: "9",
  // Malayalam
  പൂജ്യം: "0", ഒന്ന്: "1", രണ്ട്: "2", മൂന്ന്: "3", നാല്: "4", അഞ്ച്: "5",
  ആറ്: "6", ഏഴ്: "7", എട്ട്: "8", ഒമ്പത്: "9",
};

function countDigitWords(text: string): number {
  return text
    .toLowerCase()
    .split(/[\s,.\-]+/)
    .filter((tok) => DIGIT_WORDS[tok] !== undefined).length;
}

/**
 * True when free text looks like it contains an Aadhaar number, a bank account
 * number or an OTP — written as digits, in any Indian numeral script, or spoken
 * as digit words. Used on the client AND the server as a hard gate: text that
 * trips it is never sent to any AI service and never stored.
 */
export function containsSensitivePII(input: string): boolean {
  const cleaned = normalizeIndicDigits(input).trim();
  if (!cleaned) return false;

  const digitsOnly = cleaned.replace(/[\s-]/g, "");
  const mentionsSensitive =
    /(aadhaar|aadhar|ಆಧಾರ್|आधार|ఆధార్|ஆதார்|ആധാർ|bank|account|ಖಾತೆ|खाता|ఖాతా|கணக்கு|അക്കൗണ്ട്|otp|ಒಟಿಪಿ|ओटीपी)/i.test(cleaned);

  // 12-digit Aadhaar pattern (spaced or continuous)
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(cleaned)) return true;

  // 9 to 18 continuous digits (bank account or Aadhaar)
  if (/\d{9,18}/.test(digitsOnly)) {
    const isLikelyMobile = /^[6-9]\d{9}$/.test(digitsOnly) && !mentionsSensitive;
    if (!isLikelyMobile) return true;
  }

  // Digits spoken as words: 9 or more is far too long for anything non-sensitive.
  // (A 10-digit mobile number read aloud is allowed only when no sensitive word is present.)
  const wordDigits = countDigitWords(cleaned);
  if (wordDigits >= 11) return true;
  if (wordDigits >= 9 && (mentionsSensitive || wordDigits !== 10)) return true;

  // OTP / PIN mention with 4-6 digits
  if (/(otp|ಒಟಿಪಿ|ओटीपी|pin|ಪಿನ್|पिन)/i.test(cleaned)) {
    if (/\d{4,6}/.test(digitsOnly) || wordDigits >= 4) return true;
  }

  return false;
}

/** Redacts digit sequences that look like sensitive IDs before any display or logging. */
export function redactSensitiveText(input: string): string {
  return normalizeIndicDigits(input)
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "[REDACTED-AADHAAR]")
    .replace(/\b\d{9,18}\b/g, "[REDACTED-NUMBER]");
}

/** Masks sensitive values for on-screen display and printouts. */
export function maskSensitiveValue(value: string, type: FieldType): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (type === "otp") return "••••••";
  if (type === "aadhaar") return `XXXX-XXXX-${trimmed.slice(-4)}`;
  if (type === "bank_account") return `XXXXXX${trimmed.slice(-4)}`;
  return trimmed;
}

/** Field types whose values must never reach AI or storage. */
export function isSensitiveType(type: FieldType): boolean {
  return type === "aadhaar" || type === "bank_account" || type === "otp";
}

export function validateFieldValue(
  field: Pick<FormField, "type" | "required" | "validation">,
  rawValue: string
): { valid: boolean } {
  const value = rawValue.trim();
  if (field.required && !value) return { valid: false };
  if (!value) return { valid: true };

  const normalized =
    isSensitiveType(field.type) || field.type === "tel"
      ? value.replace(/[\s-]/g, "")
      : value;
  const v = field.validation;

  if (v.minLength && normalized.length < v.minLength) return { valid: false };
  if (v.maxLength && normalized.length > v.maxLength) return { valid: false };

  if (field.type === "number") {
    const num = Number(normalized);
    if (Number.isNaN(num)) return { valid: false };
    if (v.min !== undefined && num < v.min) return { valid: false };
    if (v.max !== undefined && num > v.max) return { valid: false };
  }

  if (v.pattern && !new RegExp(v.pattern).test(normalized)) return { valid: false };
  return { valid: true };
}
