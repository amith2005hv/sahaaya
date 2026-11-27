import type { SelectOption } from "@/types/form";

const KANNADA_NUMERALS: Record<string, string> = {
  "೦": "0",
  "೧": "1",
  "೨": "2",
  "೩": "3",
  "೪": "4",
  "೫": "5",
  "೬": "6",
  "೭": "7",
  "೮": "8",
  "೯": "9",
};

const DIGIT_WORDS: Record<string, string> = {
  // English
  zero: "0",
  oh: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  // Kannada digit words
  ಸೊನ್ನೆ: "0",
  ಶೂನ್ಯ: "0",
  ಒಂದು: "1",
  ಎರಡು: "2",
  ಮೂರು: "3",
  ನಾಲ್ಕು: "4",
  ಐದು: "5",
  ಆರು: "6",
  ಏಳು: "7",
  ಎಂಟು: "8",
  ಒಂಬತ್ತು: "9",
};

const KANNADA_COMPOUND_NUMBERS: Record<string, number> = {
  ಹತ್ತು: 10,
  ಹನ್ನೊಂದು: 11,
  ಹನ್ನೆರಡು: 12,
  ಹದಿಮೂರು: 13,
  ಹದಿನಾಲ್ಕು: 14,
  ಹದಿನೈದು: 15,
  ಹದಿನಾರು: 16,
  ಹದಿನೇಳು: 17,
  ಹದಿನೆಂಟು: 18,
  ಹತ್ತೊಂಬತ್ತು: 19,
  ಇಪ್ಪತ್ತು: 20,
  ಇಪ್ಪತ್ತನಾಲ್ಕು: 24,
  ಇಪ್ಪತ್ತೈದು: 25,
  ಮೂವತ್ತು: 30,
  ನಲವತ್ತು: 40,
  ಐವತ್ತು: 50,
  ಅರವತ್ತು: 60,
  ಅರವತ್ತೈದು: 65,
  ಎಪ್ಪತ್ತು: 70,
  ಎಂಬತ್ತು: 80,
  ತೊಂಬತ್ತು: 90,
  ನೂರು: 100,
};

export function normalizeKannadaDigits(input: string): string {
  return input.replace(/[೦-೯]/g, (ch) => KANNADA_NUMERALS[ch] ?? ch);
}

/**
 * Strictly on-device digit parser for sensitive fields (Aadhaar, Bank Account, OTP).
 * Never calls any server or AI API.
 */
export function parseDigitsOnDevice(transcript: string): string {
  const normalized = normalizeKannadaDigits(transcript).trim();
  if (!normalized) return "";

  const tokens = normalized.toLowerCase().split(/[\s,.-]+/);
  let out = "";

  for (const token of tokens) {
    if (!token) continue;
    if (/^\d+$/.test(token)) {
      out += token;
      continue;
    }
    if (DIGIT_WORDS[token] !== undefined) {
      out += DIGIT_WORDS[token];
    }
  }

  return out || normalized.replace(/[^\d]/g, "");
}

export interface SimpleExtractMeta {
  fieldId?: string;
  fieldType?: string;
  englishLabel?: string;
  options?: SelectOption[];
}

export function extractFieldWithSimpleRules(
  transcript: string,
  meta: SimpleExtractMeta
): {
  value: string;
  confidence: "high" | "medium" | "low";
  noteKn: string;
  noteEn: string;
} {
  const normalized = normalizeKannadaDigits(transcript).trim();
  if (!normalized) {
    return {
      value: "",
      confidence: "low",
      noteKn: "ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ.",
      noteEn: "Nothing clear was heard.",
    };
  }

  if (meta.options && meta.options.length > 0) {
    const lower = normalized.toLowerCase();
    const found = meta.options.find(
      (opt) =>
        lower.includes(opt.value.toLowerCase()) ||
        lower.includes(opt.labelEn.toLowerCase()) ||
        normalized.includes(opt.labelKn) ||
        (opt.value === "farmer" &&
          (normalized.includes("ರೈತ") ||
            normalized.includes("ವ್ಯವಸಾಯ") ||
            normalized.includes("ಕೃಷಿ")))
    );
    if (found) {
      return {
        value: found.value,
        confidence: "high",
        noteKn: `ಆಯ್ಕೆ ಗುರುತಿಸಲಾಗಿದೆ: ${found.labelKn}`,
        noteEn: `Matched option: ${found.labelEn}`,
      };
    }
    return {
      value: meta.options[0].value,
      confidence: "low",
      noteKn: "ದಯವಿಟ್ಟು ಸರಿಯಾದ ಆಯ್ಕೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.",
      noteEn: "Please verify the selected option.",
    };
  }

  if (meta.fieldType === "tel") {
    const digits = parseDigitsOnDevice(normalized).slice(0, 10);
    return {
      value: digits,
      confidence: digits.length === 10 ? "high" : "medium",
      noteKn: "ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯ ಅಂಕಿಗಳನ್ನು ತೆಗೆದುಕೊಳ್ಳಲಾಗಿದೆ.",
      noteEn: "Extracted phone digits using local rules.",
    };
  }

  if (meta.fieldType === "number") {
    const rawDigits = normalized.replace(/[^\d]/g, "");
    if (rawDigits) {
      return {
        value: rawDigits,
        confidence: "high",
        noteKn: "ಸಂಖ್ಯೆಯನ್ನು ಗುರುತಿಸಲಾಗಿದೆ.",
        noteEn: "Extracted number using local rules.",
      };
    }

    // Simple Kannada number words fallback (e.g. ಅರವತ್ತೈದು -> 65, ಇಪ್ಪತ್ತನಾಲ್ಕು ಸಾವಿರ -> 24000)
    let total = 0;
    let current = 0;
    for (const word of normalized.split(/\s+/)) {
      if (word === "ಸಾವಿರ") {
        total += (current || 1) * 1000;
        current = 0;
      } else if (KANNADA_COMPOUND_NUMBERS[word] !== undefined) {
        current += KANNADA_COMPOUND_NUMBERS[word];
      } else if (DIGIT_WORDS[word.toLowerCase()] !== undefined) {
        current += Number(DIGIT_WORDS[word.toLowerCase()]);
      }
    }
    const parsed = total + current;
    if (parsed > 0) {
      return {
        value: String(parsed),
        confidence: "medium",
        noteKn: "ಕನ್ನಡ ಪದಗಳಿಂದ ಸಂಖ್ಯೆಯನ್ನು ಓದಲಾಗಿದೆ.",
        noteEn: "Parsed Kannada number words locally.",
      };
    }

    return {
      value: normalized,
      confidence: "low",
      noteKn: "ಸಂಖ್ಯೆ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ, ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ.",
      noteEn: "Could not detect a clear number; please check.",
    };
  }

  if (meta.fieldId === "ifsc_code") {
    const cleanedIfsc = parseIfscFromSpeech(normalized);
    return {
      value: cleanedIfsc,
      confidence: cleanedIfsc.length === 11 ? "high" : "medium",
      noteKn: "IFSC ಕೋಡ್ ಸಿದ್ಧಪಡಿಸಲಾಗಿದೆ.",
      noteEn: "Formatted IFSC code using local rules.",
    };
  }

  // Strip common conversational Kannada prefixes/suffixes for names & places
  const cleaned = normalized
    .replace(/^(ನನ್ನ ಹೆಸರು|ನನ್ ಹೆಸರು|ನಾನು|ನಮ್ಮ ಊರು|ನನ್ನ ಊರು|ನನಗೆ)\s+/g, "")
    .replace(/\s+(ಎಂದು|ಕಣಪ್ಪ|ಅಂತ|ಇದೆ|ಆಗಿದೆ)$/g, "")
    .trim();

  return {
    value: cleaned || normalized,
    confidence: "medium",
    noteKn: "ಸರಳ ನಿಯಮಗಳಿಂದ ಉತ್ತರವನ್ನು ತೆಗೆದುಕೊಳ್ಳಲಾಗಿದೆ.",
    noteEn: "Extracted answer using simple local rules.",
  };
}

function parseIfscFromSpeech(input: string): string {
  const letters = input
    .replace(/ಎಸ್/g, "S")
    .replace(/ಎಂ/g, "M")
    .replace(/ಪಿ/g, "P")
    .replace(/ಎಲ್/g, "L");
  const normalized = parseDigitsOnDevice(letters) ? letters : letters;
  const converted = normalized
    .split(/\s+/)
    .map((tok) => {
      const lower = tok.toLowerCase();
      if (DIGIT_WORDS[lower] !== undefined) return DIGIT_WORDS[lower];
      return tok;
    })
    .join("");
  return converted.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

export function explainFieldWithSimpleRules(meta: {
  englishLabel?: string;
  plainKannadaExplanation?: string;
  validationMessageKn?: string;
  validationMessageEn?: string;
  sampleValue?: string;
}): { explanationKn: string; explanationEn: string } {
  const baseKn =
    meta.plainKannadaExplanation || "ಈ ಪ್ರಶ್ನೆಗೆ ನಿಮ್ಮ ಸರಿಯಾದ ಮಾಹಿತಿ ನೀಡಿ.";
  const hintKn = meta.sampleValue
    ? ` ಉದಾಹರಣೆಗೆ: ${meta.sampleValue}.`
    : meta.validationMessageKn
      ? ` ${meta.validationMessageKn}`
      : "";

  const baseEn = `This asks for your ${meta.englishLabel || "detail"} so the form is complete.`;
  const hintEn = meta.sampleValue
    ? ` Example: ${meta.sampleValue}.`
    : meta.validationMessageEn
      ? ` ${meta.validationMessageEn}`
      : "";

  return {
    explanationKn: `${baseKn}${hintKn}`.trim(),
    explanationEn: `${baseEn}${hintEn}`.trim(),
  };
}
