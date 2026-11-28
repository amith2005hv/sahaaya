import type { FormField, Language } from "@/types/form";
import { tx } from "@/lib/lang";
import { maskSensitiveValue } from "@/lib/privacy";

/** Value as shown on screen and on the printout. */
export function displayAnswer(
  field: FormField,
  raw: string,
  lang: Language,
  options: { reveal?: boolean } = {}
): string {
  if (!raw) return "";
  if (field.sensitive) {
    return options.reveal ? raw : maskSensitiveValue(raw, field.type);
  }
  if (field.type === "select" && field.options) {
    const opt = field.options.find((o) => o.value === raw);
    if (opt) return tx(opt.label, lang);
  }
  return raw;
}

/**
 * Text for reading one answer aloud. Private numbers are never spoken.
 * Phone numbers are spaced out so they are read digit by digit.
 */
export function answerSpeechText(
  field: FormField,
  raw: string,
  lang: Language,
  text: { notFilled: string; privateNotRead: string }
): string {
  const label = tx(field.label, lang);
  if (field.sensitive) return `${label}. ${raw ? text.privateNotRead : text.notFilled}`;
  if (!raw) return `${label}. ${text.notFilled}`;
  const value = displayAnswer(field, raw, lang);
  const spoken = field.type === "tel" ? value.split("").join(" ") : value;
  return `${label}. ${spoken}`;
}
