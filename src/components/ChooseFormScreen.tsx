"use client";

import {
  ArrowLeft,
  ArrowRight,
  Clock,
  HeartHandshake,
  Landmark,
  ShieldAlert,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type { Language, SampleForm } from "@/types/form";

interface ChooseFormScreenProps {
  lang: Language;
  forms: SampleForm[];
  onSelectForm: (form: SampleForm) => void;
  onBack: () => void;
}

export function ChooseFormScreen({
  lang,
  forms,
  onSelectForm,
  onBack,
}: ChooseFormScreenProps) {
  const t = UI_TEXT[lang];

  return (
    <section className="flex flex-col gap-5">
      <div className="rounded-3xl border-2 border-slate-900 bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-extrabold text-slate-950 sm:text-3xl">
          {t.chooseTitle}
        </h1>
        <p className="mt-2 text-lg font-medium text-slate-700">
          {t.chooseSubtitle}
        </p>
      </div>

      <div className="flex flex-col gap-5">
        {forms.map((form) => {
          const Icon = form.icon === "pension" ? HeartHandshake : Landmark;
          const primaryTitle = lang === "kn" ? form.titleKn : form.titleEn;
          const secondaryTitle = lang === "kn" ? form.titleEn : form.titleKn;
          const subtitle = lang === "kn" ? form.subtitleKn : form.subtitleEn;
          const badge = lang === "kn" ? form.badgeKn : form.badgeEn;
          const sensitiveCount = form.fields.filter((f) => f.sensitive).length;

          return (
            <article
              key={form.id}
              className="rounded-3xl border-2 border-slate-900 bg-white p-5 shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-slate-900 bg-amber-200 text-slate-950">
                  <Icon className="h-8 w-8" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-amber-900 bg-amber-100 px-3 py-1 text-sm font-extrabold text-amber-950">
                  {badge}
                </span>
              </div>

              <h2 className="mt-4 text-2xl font-extrabold text-slate-950">
                {primaryTitle}
              </h2>
              <p className="text-base font-bold text-slate-600">
                {secondaryTitle}
              </p>
              <p className="mt-2 text-lg font-medium leading-snug text-slate-800">
                {subtitle}
              </p>

              <div className="mt-4 flex flex-wrap gap-3 text-base font-bold text-slate-800">
                <span className="rounded-xl bg-slate-100 px-3 py-1.5">
                  {form.fields.length} {t.questionsLabel}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5">
                  <Clock className="h-4 w-4" aria-hidden="true" />~
                  {form.estimatedMinutes} {t.minutesLabel}
                </span>
                {sensitiveCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 px-3 py-1.5 text-emerald-950">
                    <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                    {lang === "kn"
                      ? `${sensitiveCount} ಖಾಸಗಿ ಪ್ರಶ್ನೆ (ಫೋನ್ ಒಳಗೆ ಮಾತ್ರ)`
                      : `${sensitiveCount} local-only private fields`}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => onSelectForm(form)}
                className="mt-5 flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-950 bg-emerald-800 px-5 py-3 text-xl font-extrabold text-white shadow-sm hover:bg-emerald-900 active:scale-[0.98]"
              >
                <span>{t.fillFormBtn}</span>
                <ArrowRight className="h-6 w-6" aria-hidden="true" />
              </button>
            </article>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onBack}
        className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-white px-5 py-3 text-lg font-extrabold text-slate-950 hover:bg-slate-100"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        <span>{t.backBtn}</span>
      </button>
    </section>
  );
}
