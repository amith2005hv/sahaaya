import type { LText, SelectOption } from "@/types/form";
import { DIGIT_WORDS, normalizeIndicDigits } from "@/lib/privacy";

const NUMBER_WORDS: Record<string, number> = {
  // Kannada
  ಹತ್ತು: 10, ಇಪ್ಪತ್ತು: 20, ಇಪ್ಪತ್ತನಾಲ್ಕು: 24, ಇಪ್ಪತ್ತೈದು: 25, ಮೂವತ್ತು: 30,
  ನಲವತ್ತು: 40, ಐವತ್ತು: 50, ಅರವತ್ತು: 60, ಅರವತ್ತೈದು: 65, ಎಪ್ಪತ್ತು: 70,
  ಎಂಬತ್ತು: 80, ತೊಂಬತ್ತು: 90, ನೂರು: 100,
  // Hindi / Bhojpuri
  दस: 10, बीस: 20, चौबीस: 24, पच्चीस: 25, तीस: 30, चालीस: 40, पचास: 50,
  साठ: 60, पैंसठ: 65, सत्तर: 70, अस्सी: 80, नब्बे: 90, सौ: 100,
  // Telugu
  అరవై: 60, అరవైఐదు: 65, డెబ్బై: 70, ఎనభై: 80, తొంభై: 90, వంద: 100,
  // Tamil
  அறுபது: 60, அறுபத்தைந்து: 65, எழுபது: 70, எண்பது: 80, தொண்ணூறு: 90, நூறு: 100,
  // Malayalam
  അറുപത്: 60, അറുപത്തഞ്ച്: 65, എഴുപത്: 70, എൺപത്: 80, തൊണ്ണൂറ്: 90, നൂറ്: 100,
};

const THOUSAND_WORDS = ["ಸಾವಿರ", "हज़ार", "हजार", "వేయి", "వెయ్యి", "ஆயிரம்", "ആയിരം", "thousand"];

/**
 * Strictly on-device digit parser for sensitive fields (Aadhaar, bank account, OTP).
 * Never calls any server or AI API.
 */
export function parseDigitsOnDevice(transcript: string): string {
  const normalized = normalizeIndicDigits(transcript).trim();
  if (!normalized) return "";

  const tokens = normalized.toLowerCase().split(/[\s,.-]+/);
  let out = "";
  for (const token of tokens) {
    if (!token) continue;
    if (/^\d+$/.test(token)) {
      out += token;
    } else if (DIGIT_WORDS[token] !== undefined) {
      out += DIGIT_WORDS[token];
    }
  }
  return out || normalized.replace(/[^\d]/g, "");
}

export interface SimpleExtractMeta {
  fieldId?: string;
  fieldType?: string;
  options?: SelectOption[];
}

export interface SimpleExtractResult {
  value: string;
  confidence: "high" | "medium" | "low";
}

function allLabels(label: LText): string[] {
  return Object.values(label).filter((s): s is string => Boolean(s));
}

export function extractFieldWithSimpleRules(
  transcript: string,
  meta: SimpleExtractMeta
): SimpleExtractResult {
  const normalized = normalizeIndicDigits(transcript).trim();
  if (!normalized) return { value: "", confidence: "low" };

  if (meta.options && meta.options.length > 0) {
    const lower = normalized.toLowerCase();
    const found = meta.options.find((opt) => {
      if (lower.includes(opt.value.toLowerCase().replace(/_/g, " "))) return true;
      return allLabels(opt.label).some((l) => {
        // match on the first label word group, e.g. "Farmer" or "ರೈತ"
        const core = l.split("/")[0].trim().toLowerCase();
        return core.length > 1 && lower.includes(core);
      });
    });
    if (found) return { value: found.value, confidence: "high" };
    return { value: "", confidence: "low" };
  }

  if (meta.fieldType === "tel") {
    const digits = parseDigitsOnDevice(normalized).slice(0, 10);
    return { value: digits, confidence: digits.length === 10 ? "high" : "medium" };
  }

  if (meta.fieldType === "number") {
    const rawDigits = normalized.match(/\d+/)?.[0];
    if (rawDigits) return { value: rawDigits, confidence: "high" };

    let total = 0;
    let current = 0;
    for (const word of normalized.split(/\s+/)) {
      if (THOUSAND_WORDS.includes(word.toLowerCase())) {
        total += (current || 1) * 1000;
        current = 0;
      } else if (NUMBER_WORDS[word] !== undefined) {
        current += NUMBER_WORDS[word];
      } else if (DIGIT_WORDS[word.toLowerCase()] !== undefined) {
        current += Number(DIGIT_WORDS[word.toLowerCase()]);
      }
    }
    const parsed = total + current;
    if (parsed > 0) return { value: String(parsed), confidence: "medium" };
    return { value: normalized, confidence: "low" };
  }

  if (meta.fieldId === "ifsc_code") {
    const cleaned = normalized
      .split(/\s+/)
      .map((tok) => DIGIT_WORDS[tok.toLowerCase()] ?? tok)
      .join("")
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase();
    return { value: cleaned, confidence: cleaned.length === 11 ? "high" : "medium" };
  }

  // Strip common conversational lead-ins for names and places.
  const cleaned = normalized
    .replace(
      /^(ನನ್ನ ಹೆಸರು|ನನ್ನ ಊರು|ನನ್ನ ತಂದೆಯ ಹೆಸರು|ನಾನು|मेरा नाम|मेरे पिता का नाम|मेरा गाँव|నా పేరు|నా ఊరు|என் பெயர்|என் ஊர்|എന്റെ പേര്|എന്റെ നാട്|my name is|i am|i live in)\s+/i,
      ""
    )
    .replace(/\s+(ಎಂದು|ಅಂತ|ಇದೆ|ಆಗಿದೆ|है|हूँ|ఉంది|ఆనీ|இருக்கிறது|ആണ്)$/i, "")
    .trim();

  return { value: cleaned || normalized, confidence: "medium" };
}

/** Local "What does this mean?" used in demo mode and as a fallback. */
export function explainFieldLocally(parts: {
  hint: string;
  why?: string;
}): string {
  return [parts.hint, parts.why].filter(Boolean).join(" ");
}
