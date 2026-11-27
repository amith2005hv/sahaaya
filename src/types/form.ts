export type Language = "kn" | "en";

export type FieldType =
  | "text"
  | "number"
  | "date"
  | "select"
  | "tel"
  | "aadhaar"
  | "bank_account"
  | "otp";

export interface FieldValidation {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  messageEn: string;
  messageKn: string;
}

export interface SelectOption {
  value: string;
  labelEn: string;
  labelKn: string;
}

export interface DemoSample {
  labelEn: string;
  labelKn: string;
  value: string;
  spokenTranscriptKn: string;
}

export interface FormField {
  id: string;
  englishLabel: string;
  plainKannadaExplanation: string;
  kannadaQuestion: string;
  englishQuestion: string;
  whyNeededKn?: string;
  whyNeededEn?: string;
  type: FieldType;
  required: boolean;
  sensitive: boolean;
  validation: FieldValidation;
  options?: SelectOption[];
  demoSamples?: DemoSample[];
}

export interface SampleForm {
  id: string;
  titleEn: string;
  titleKn: string;
  subtitleEn: string;
  subtitleKn: string;
  badgeEn: string;
  badgeKn: string;
  icon: "pension" | "bank";
  estimatedMinutes: number;
  fields: FormField[];
}

export type ScreenName =
  | "home"
  | "choose"
  | "fill"
  | "review"
  | "privacy";

export interface AiEventRecord {
  id: string;
  fieldId: string;
  fieldLabel: string;
  action: "extract" | "explain";
  mode: "demo" | "live";
  summary: string;
  timestamp: string;
}
