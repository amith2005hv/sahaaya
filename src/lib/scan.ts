import type { FieldType, FormField, LText, SampleForm } from "@/types/form";
import type { Language } from "@/types/form";

export const MAX_SCAN_FIELDS = 20;
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // decoded size
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Checks the base64 image sent by the browser. Returns an error string or null. */
export function validateScanImage(data: unknown, mimeType: unknown): string | null {
  if (typeof data !== "string" || data.length < 100) return "No photo received.";
  if (typeof mimeType !== "string" || !ALLOWED_IMAGE_TYPES.includes(mimeType)) {
    return "Use a JPEG, PNG or WebP photo.";
  }
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(data)) return "The photo data is not valid.";
  const approxBytes = Math.floor((data.length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BYTES) return "That photo is too large.";
  return null;
}

const SENSITIVE_LABELS: { type: FieldType; pattern: RegExp }[] = [
  { type: "otp", pattern: /\b(otp|one[- ]time|verification code)\b|ಒಟಿಪಿ|ओटीपी/i },
  { type: "aadhaar", pattern: /aadhaar|aadhar|uidai|ಆಧಾರ್|आधार|ఆధార్|ஆதார்|ആധാർ/i },
  {
    type: "bank_account",
    pattern: /(bank\s*)?a\/?c(ount)?\s*(no|number|num)|account\s*(no|number)|passbook\s*no|ಖಾತೆ\s*ಸಂಖ್ಯೆ|खाता\s*संख्या|खाता\s*नंबर/i,
  },
];

/** Label rules can make a field private; a claimed private field is never made less private. */
export function classifyScannedField(label: string, claimed: string): FieldType {
  for (const { type, pattern } of SENSITIVE_LABELS) {
    if (pattern.test(label)) return type;
  }
  if (claimed === "aadhaar" || claimed === "bank_account" || claimed === "otp") {
    return claimed; // stay on the careful side: a claimed private field stays private
  }
  if (["text", "number", "date", "select", "tel"].includes(claimed)) {
    return claimed as FieldType;
  }
  return "text";
}

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

const VALIDATION_BY_TYPE: Record<string, FormField["validation"]> = {
  aadhaar: { pattern: "^[0-9]{12}$", minLength: 12, maxLength: 12 },
  bank_account: { pattern: "^[0-9]{9,18}$", minLength: 9, maxLength: 18 },
  otp: { pattern: "^[0-9]{4,8}$", minLength: 4, maxLength: 8 },
  tel: { pattern: "^[6-9][0-9]{9}$", minLength: 10, maxLength: 10 },
  number: { min: 0, max: 100000000 },
  date: { minLength: 6, maxLength: 20 },
  text: { minLength: 1, maxLength: 200 },
  select: {},
};

const ERROR_EN: Record<string, string> = {
  aadhaar: "Enter a 12-digit sample number (digits only).",
  bank_account: "Enter a 9 to 18 digit sample number.",
  otp: "Enter the practice code (4 to 8 digits).",
  tel: "Enter a valid 10-digit mobile number starting with 6-9.",
  number: "Enter a number.",
  date: "Enter a date, for example 15/08/1960.",
  text: "Please fill this in.",
  select: "Please choose one option.",
};

interface RawScanField {
  label?: unknown;
  labelEn?: unknown;
  question?: unknown;
  questionEn?: unknown;
  hint?: unknown;
  hintEn?: unknown;
  type?: unknown;
  required?: unknown;
  options?: unknown;
}

function two(en: string, local: string, lang: Language): LText {
  return lang === "en" || !local ? { en } : { en, [lang]: local };
}

/**
 * Turns the photo reader's raw JSON into a safe form. Anything unexpected is
 * dropped, sensitive fields are decided by label rules, and the result is capped.
 */
export function normalizeScanResult(raw: unknown, lang: Language): SampleForm | null {
  if (!raw || typeof raw !== "object") return null;
  const list = (raw as { fields?: unknown }).fields;
  if (!Array.isArray(list)) return null;

  const fields: FormField[] = [];
  for (const item of list.slice(0, MAX_SCAN_FIELDS)) {
    if (!item || typeof item !== "object") continue;
    const f = item as RawScanField;
    const labelEn = clip(f.labelEn, 80) || clip(f.label, 80);
    if (!labelEn) continue;

    const type = classifyScannedField(`${clip(f.label, 80)} ${labelEn}`, clip(f.type, 20));
    const sensitive = type === "aadhaar" || type === "bank_account" || type === "otp";

    let options: FormField["options"];
    if (type === "select" && Array.isArray(f.options)) {
      options = f.options
        .map((o) => (o && typeof o === "object" ? (o as { value?: unknown; label?: unknown }) : null))
        .filter((o): o is { value?: unknown; label?: unknown } => o !== null)
        .map((o, i) => {
          const label = clip(o.label, 60) || clip(o.value, 60);
          return { value: `opt_${i}`, label: { en: label } as LText };
        })
        .filter((o) => o.label.en)
        .slice(0, 12);
    }
    const finalType: FieldType = type === "select" && (!options || options.length < 2) ? "text" : type;

    const question = clip(f.question, 200);
    const hint = clip(f.hint, 300);
    const errorEn = ERROR_EN[finalType] ?? ERROR_EN.text;

    fields.push({
      id: `scan_${fields.length + 1}`,
      label: { en: labelEn },
      question: two(clip(f.questionEn, 200) || `What should be written for "${labelEn}"?`, question, lang),
      hint: two(clip(f.hintEn, 300) || `This box on the form is called "${labelEn}".`, hint, lang),
      why: sensitive
        ? { en: "Stays on this phone only. It is never sent to AI or saved." }
        : undefined,
      error: { en: errorEn },
      type: finalType,
      required: f.required === false ? false : true,
      sensitive,
      validation: VALIDATION_BY_TYPE[finalType] ?? {},
      options: finalType === "select" ? options : undefined,
    });
  }

  if (fields.length === 0) return null;

  return {
    id: "scanned-form",
    title: { en: "Form from your photo" },
    subtitle: { en: "Questions made from the boxes in your photo" },
    icon: "scan",
    estimatedMinutes: Math.max(2, Math.ceil(fields.length / 2)),
    fields,
    scanned: true,
    scanDemo: false,
  };
}

/** The labelled demo result used when no GEMINI_API_KEY is set. Not read from any photo. */
export function buildDemoScanForm(): SampleForm {
  const text = (en: string, kn: string, hi: string): LText => ({ en, kn, hi });
  const mk = (
    id: string,
    type: FieldType,
    required: boolean,
    label: LText,
    question: LText,
    hint: LText,
    extra: Partial<FormField> = {}
  ): FormField => ({
    id,
    label,
    question,
    hint,
    error: { en: ERROR_EN[type] ?? ERROR_EN.text },
    type,
    required,
    sensitive: type === "aadhaar" || type === "bank_account" || type === "otp",
    validation: VALIDATION_BY_TYPE[type] ?? {},
    ...extra,
  });

  return {
    id: "scanned-form-demo",
    title: text("Demo: scanned form example", "ಡೆಮೊ: ಸ್ಕ್ಯಾನ್ ಮಾಡಿದ ಅರ್ಜಿಯ ಉದಾಹರಣೆ", "डेमो: स्कैन किए फ़ॉर्म का उदाहरण"),
    subtitle: text(
      "Built-in example — not read from your photo",
      "ಅಂತರ್ಗತ ಉದಾಹರಣೆ — ನಿಮ್ಮ ಫೋಟೋದಿಂದ ಓದಿದ್ದಲ್ಲ",
      "अंतर्निहित उदाहरण — आपकी फ़ोटो से नहीं पढ़ा गया"
    ),
    icon: "scan",
    estimatedMinutes: 3,
    scanned: true,
    scanDemo: true,
    fields: [
      mk("scan_1", "text", true, text("Name of applicant", "ಅರ್ಜಿದಾರರ ಹೆಸರು", "आवेदक का नाम"),
        text("What is your name?", "ನಿಮ್ಮ ಹೆಸರು ಏನು?", "आपका नाम क्या है?"),
        text("Write the name as it is on your documents.", "ದಾಖಲೆಗಳಲ್ಲಿ ಇರುವಂತೆ ಹೆಸರು ಹೇಳಿ.", "दस्तावेज़ों में जैसा नाम है वैसा बताएँ।"),
        { memoryKey: "name", validation: { minLength: 2, maxLength: 80 } }),
      mk("scan_2", "text", true, text("Village / Town", "ಊರು", "गाँव / कस्बा"),
        text("Which village or town do you live in?", "ನೀವು ಯಾವ ಊರಿನಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ?", "आप किस गाँव या कस्बे में रहते हैं?"),
        text("Say the name of your village or town.", "ನಿಮ್ಮ ಊರಿನ ಹೆಸರು ಹೇಳಿ.", "अपने गाँव या कस्बे का नाम बताएँ।"),
        { memoryKey: "village", validation: { minLength: 3, maxLength: 100 } }),
      mk("scan_3", "tel", true, text("Mobile number", "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ", "मोबाइल नंबर"),
        text("What is your 10-digit mobile number?", "ನಿಮ್ಮ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಯಾವುದು?", "आपका 10 अंकों का मोबाइल नंबर क्या है?"),
        text("Say it digit by digit.", "ಒಂದೊಂದೇ ಅಂಕಿ ಹೇಳಿ.", "एक-एक अंक बोलें।")),
      mk("scan_4", "date", false, text("Date of birth", "ಹುಟ್ಟಿದ ದಿನಾಂಕ", "जन्म तिथि"),
        text("What is your date of birth?", "ನಿಮ್ಮ ಹುಟ್ಟಿದ ದಿನಾಂಕ ಯಾವುದು?", "आपकी जन्म तिथि क्या है?"),
        text("Say day, month and year.", "ದಿನ, ತಿಂಗಳು, ವರ್ಷ ಹೇಳಿ.", "दिन, महीना और साल बताएँ।")),
      mk("scan_5", "aadhaar", true, text("Aadhaar number", "ಆಧಾರ್ ಸಂಖ್ಯೆ", "आधार संख्या"),
        text("Enter a 12-digit sample number.", "12 ಅಂಕಿಯ ಮಾದರಿ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.", "12 अंकों की नमूना संख्या लिखें।"),
        text("Use a made-up practice number. It never goes to AI.", "ಕಲ್ಪಿತ ಸಂಖ್ಯೆ ಬಳಸಿ. ಇದು AI ಗೆ ಹೋಗುವುದಿಲ್ಲ.", "बनावटी नंबर डालें। यह AI को नहीं जाता।"),
        { why: { en: "Stays on this phone only. It is never sent to AI or saved." } }),
    ],
  };
}
