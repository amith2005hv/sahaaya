export type Language = "kn" | "en" | "hi" | "te" | "ta" | "ml" | "tcy" | "bho";

/** A text in several languages. English is always present and is the last fallback. */
export type LText = Partial<Record<Language, string>> & { en: string };

export type FieldType =
  | "text"
  | "number"
  | "date"
  | "select"
  | "tel"
  | "aadhaar"
  | "bank_account"
  | "otp";

/** The only three things Sahaaya may remember on the device (with permission). */
export type MemoryKey = "name" | "village" | "family";

export interface FieldValidation {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
}

export interface SelectOption {
  value: string;
  label: LText;
}

export interface DemoSample {
  /** The value this demo button fills in (same in every language). */
  value: string;
  /** A pretend spoken sentence, passed through the normal voice pipeline. */
  transcript: string;
}

export interface FormField {
  id: string;
  /** Short label as printed on the form (English is the printed label). */
  label: LText;
  question: LText;
  hint: LText;
  why?: LText;
  error: LText;
  type: FieldType;
  required: boolean;
  sensitive: boolean;
  validation: FieldValidation;
  options?: SelectOption[];
  memoryKey?: MemoryKey;
  demoSamples?: DemoSample[];
}

export type FormIcon = "pension" | "bank" | "scan";

export interface SampleForm {
  id: string;
  title: LText;
  subtitle: LText;
  icon: FormIcon;
  estimatedMinutes: number;
  fields: FormField[];
  /** True when the field list came from a photo (live or demo). */
  scanned?: boolean;
  /** True when the scanned list is the canned demo result, not read from the photo. */
  scanDemo?: boolean;
}

export type ScreenName =
  | "home"
  | "choose"
  | "scan"
  | "fill"
  | "review"
  | "print"
  | "privacy";

export interface AiEventRecord {
  id: string;
  fieldId: string;
  fieldLabel: string;
  action: "extract" | "explain" | "scan" | "speech";
  mode: "demo" | "live";
  summary: string;
  timestamp: string;
}
