import oldAgePension from "@/data/forms/old-age-pension.json";
import bankKyc from "@/data/forms/bank-kyc.json";
import type { SampleForm } from "@/types/form";

export const SAMPLE_FORMS: SampleForm[] = [
  oldAgePension as SampleForm,
  bankKyc as SampleForm,
];

export function getFormById(id: string): SampleForm | undefined {
  return SAMPLE_FORMS.find((form) => form.id === id);
}
