import type { FieldType, FormField } from "@/types/form";

/**
 * Checks whether free text looks like an Aadhaar number, bank account number,
 * or OTP sequence. Used on both client and server as a hard safety gate so
 * sensitive identifiers are never sent to any AI API or logged.
 */
export function containsSensitivePII(input: string): boolean {
  const cleaned = input.trim();
  if (!cleaned) return false;

  const digitsOnly = cleaned.replace(/[\s-]/g, "");

  // 12-digit Aadhaar pattern (spaced or continuous)
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(cleaned)) {
    return true;
  }

  // 9 to 18 continuous digits (bank account or Aadhaar)
  if (/\d{9,18}/.test(digitsOnly)) {
    // Allow normal 10-digit Indian mobile numbers ONLY if not preceded by bank/aadhaar/account words
    const isLikelyMobile =
      /^[6-9]\d{9}$/.test(digitsOnly) &&
      !/(aadhaar|aadhar|ಆಧಾರ್|bank|account|ಖಾತೆ|otp|ಒಟಿಪಿ)/i.test(cleaned);
    if (!isLikelyMobile) {
      return true;
    }
  }

  // Explicit OTP mention with 4-6 digits
  if (/(otp|ಒಟಿಪಿ|pin|ಪಿನ್)/i.test(cleaned) && /\d{4,6}/.test(digitsOnly)) {
    return true;
  }

  return false;
}

/**
 * Redacts digit sequences that look like sensitive IDs before any display or logging.
 */
export function redactSensitiveText(input: string): string {
  return input
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "[REDACTED-AADHAAR]")
    .replace(/\b\d{9,18}\b/g, "[REDACTED-NUMBER]");
}

/**
 * Masks sensitive values for safe on-screen display on the Review & Privacy screens.
 */
export function maskSensitiveValue(value: string, type: FieldType): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  if (type === "otp") {
    return "••••••";
  }

  if (type === "aadhaar") {
    const last4 = trimmed.slice(-4);
    return `XXXX-XXXX-${last4}`;
  }

  if (type === "bank_account") {
    const last4 = trimmed.slice(-4);
    return `XXXXXX${last4}`;
  }

  return trimmed;
}

export function validateFieldValue(
  field: FormField,
  rawValue: string
): { valid: boolean; errorKn?: string; errorEn?: string } {
  const value = rawValue.trim();

  if (field.required && !value) {
    return {
      valid: false,
      errorKn: "ದಯವಿಟ್ಟು ಈ ಮಾಹಿತಿಯನ್ನು ತುಂಬಿ.",
      errorEn: "Please fill in this information.",
    };
  }

  if (!value) {
    return { valid: true };
  }

  const normalized =
    field.type === "aadhaar" ||
    field.type === "bank_account" ||
    field.type === "otp" ||
    field.type === "tel"
      ? value.replace(/[\s-]/g, "")
      : value;

  const { validation } = field;

  if (validation.minLength && normalized.length < validation.minLength) {
    return {
      valid: false,
      errorKn: validation.messageKn,
      errorEn: validation.messageEn,
    };
  }

  if (validation.maxLength && normalized.length > validation.maxLength) {
    return {
      valid: false,
      errorKn: validation.messageKn,
      errorEn: validation.messageEn,
    };
  }

  if (field.type === "number") {
    const num = Number(normalized);
    if (Number.isNaN(num)) {
      return {
        valid: false,
        errorKn: validation.messageKn,
        errorEn: validation.messageEn,
      };
    }
    if (validation.min !== undefined && num < validation.min) {
      return {
        valid: false,
        errorKn: validation.messageKn,
        errorEn: validation.messageEn,
      };
    }
    if (validation.max !== undefined && num > validation.max) {
      return {
        valid: false,
        errorKn: validation.messageKn,
        errorEn: validation.messageEn,
      };
    }
  }

  if (validation.pattern) {
    const regex = new RegExp(validation.pattern);
    if (!regex.test(normalized)) {
      return {
        valid: false,
        errorKn: validation.messageKn,
        errorEn: validation.messageEn,
      };
    }
  }

  return { valid: true };
}
