"use client";

import { ArrowLeft, Camera, Clock, FileQuestion } from "lucide-react";
import { BankArt, PensionArt, ScanArt } from "@/components/Illustrations";
import { Photo } from "@/components/Photo";
import { getUiText } from "@/lib/i18n";
import { tx } from "@/lib/lang";
import type { Language, SampleForm } from "@/types/form";

interface ChooseFormScreenProps {
  lang: Language;
  forms: SampleForm[];
  onSelectForm: (form: SampleForm) => void;
  onScan: () => void;
  onBack: () => void;
}

export function ChooseFormScreen({ lang, forms, onSelectForm, onScan, onBack }: ChooseFormScreenProps) {
  const t = getUiText(lang);

  return (
    <section className="flex flex-col gap-5">
      <div>
        <button type="button" onClick={onBack} className="btn btn-ghost btn-sm mb-3">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.backBtn}
        </button>
        <h1 className="text-3xl font-extrabold text-[var(--navy-900)]">{t.chooseTitle}</h1>
        <p className="mt-1 text-lg text-[var(--ink-soft)]">{t.chooseSubtitle}</p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {forms.map((form) => {
          const Art = form.icon === "bank" ? BankArt : PensionArt;
          return (
            <article key={form.id} className="card flex flex-col overflow-hidden">
              <Photo slot={form.icon === "bank" ? "bank" : "pension"} className="h-40 w-full" fallback={<Art className="h-40 w-full" />} />
              <div className="flex flex-1 flex-col gap-3 p-5">
                <span className="chip w-fit bg-amber-100 text-amber-950">{t.practiceStamp}</span>
                <h2 className="text-xl font-extrabold text-[var(--navy-900)]">{tx(form.title, lang)}</h2>
                <p className="text-[var(--ink-soft)]">{tx(form.subtitle, lang)}</p>
                <p className="flex items-center gap-2 text-sm font-bold text-[var(--navy-700)]">
                  <FileQuestion className="h-4 w-4" aria-hidden="true" />
                  {form.fields.length} {t.questionsLabel}
                  <Clock className="ml-2 h-4 w-4" aria-hidden="true" />~{form.estimatedMinutes} {t.minutesLabel}
                </p>
                <button
                  type="button"
                  onClick={() => onSelectForm(form)}
                  className="btn btn-primary mt-auto"
                >
                  {t.fillFormBtn}
                </button>
              </div>
            </article>
          );
        })}

        <article className="card flex flex-col overflow-hidden">
          <Photo slot="scan" className="h-40 w-full" fallback={<ScanArt className="h-40 w-full" />} />
          <div className="flex flex-1 flex-col gap-3 p-5">
            <span className="chip w-fit bg-[var(--navy-100)] text-[var(--navy-800)]">Gemini</span>
            <h2 className="text-xl font-extrabold text-[var(--navy-900)]">{t.scanCardTitle}</h2>
            <p className="text-[var(--ink-soft)]">{t.scanCardBody}</p>
            <button type="button" onClick={onScan} className="btn btn-accent mt-auto">
              <Camera className="h-5 w-5" aria-hidden="true" />
              {t.scanBtn}
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
