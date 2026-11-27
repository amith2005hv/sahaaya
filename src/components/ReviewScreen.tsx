"use client";

import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  LockKeyhole,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import { maskSensitiveValue } from "@/lib/privacy";
import type { Language, SampleForm } from "@/types/form";

interface ReviewScreenProps {
  lang: Language;
  form: SampleForm;
  answers: Record<string, string>;
  skippedFields: Record<string, boolean>;
  onEditField: (index: number) => void;
  onBack: () => void;
  onClearAndStartOver: () => void;
}

export function ReviewScreen({
  lang,
  form,
  answers,
  skippedFields,
  onEditField,
  onBack,
  onClearAndStartOver,
}: ReviewScreenProps) {
  const t = UI_TEXT[lang];
  const [revealSensitive, setRevealSensitive] = useState(false);
  const [completedLocal, setCompletedLocal] = useState(false);

  function formatDisplayValue(fieldIndex: number): string {
    const field = form.fields[fieldIndex];
    const raw = answers[field.id] ?? "";
    if (!raw && skippedFields[field.id]) {
      return t.leftForLaterBadge;
    }
    if (!raw) return "—";

    if (field.type === "select" && field.options) {
      const opt = field.options.find((o) => o.value === raw);
      if (opt) {
        return lang === "kn"
          ? `${opt.labelKn} (${opt.labelEn})`
          : `${opt.labelEn} (${opt.labelKn})`;
      }
    }

    if (field.sensitive && !revealSensitive) {
      return maskSensitiveValue(raw, field.type);
    }

    return raw;
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="rounded-3xl border-2 border-slate-900 bg-white p-5 shadow-sm">
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-amber-900 bg-amber-100 px-3 py-1 text-sm font-extrabold text-amber-950">
          <FileCheck2 className="h-4 w-4" aria-hidden="true" />
          <span>{t.sampleBadge}</span>
        </div>
        <h1 className="text-2xl font-extrabold text-slate-950 sm:text-3xl">
          {t.reviewTitle}
        </h1>
        <p className="mt-2 text-lg font-medium text-slate-800">
          {t.reviewSubtitle}
        </p>

        <button
          type="button"
          onClick={() => setRevealSensitive((prev) => !prev)}
          className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-slate-900 bg-slate-100 px-4 py-2 text-base font-extrabold text-slate-950"
        >
          {revealSensitive ? (
            <EyeOff className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Eye className="h-5 w-5" aria-hidden="true" />
          )}
          <span>
            {revealSensitive
              ? lang === "kn"
                ? "ಖಾಸಗಿ ಸಂಖ್ಯೆಗಳನ್ನು ಮರೆಮಾಡಿ"
                : "Hide Private Numbers"
              : lang === "kn"
                ? "ಪರಿಶೀಲಿಸಲು ಖಾಸಗಿ ಸಂಖ್ಯೆ ತೋರಿಸಿ"
                : "Temporarily Show Private Numbers"}
          </span>
        </button>
      </div>

      {/* Filled Fields Summary */}
      <div className="flex flex-col gap-3">
        {form.fields.map((field, index) => {
          const isLeftForLater =
            !answers[field.id] && Boolean(skippedFields[field.id]);
          return (
            <div
              key={field.id}
              className="flex items-start justify-between gap-3 rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-sm"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-extrabold uppercase text-slate-600">
                    {field.englishLabel}
                  </p>
                  {field.sensitive && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-950">
                      <LockKeyhole className="h-3 w-3" aria-hidden="true" />
                      {lang === "kn" ? "ಸ್ಥಳೀಯ ಮಾತ್ರ" : "Local Only"}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-base font-bold text-slate-800">
                  {field.kannadaQuestion}
                </p>
                <p
                  className={`mt-2 break-words text-2xl font-extrabold ${
                    isLeftForLater ? "text-amber-800" : "text-slate-950"
                  }`}
                >
                  {formatDisplayValue(index)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onEditField(index)}
                className="flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-xl border-2 border-slate-900 bg-amber-200 px-3 py-2 text-base font-extrabold text-slate-950 hover:bg-amber-300"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span>{t.editBtn}</span>
              </button>
            </div>
          );
        })}
      </div>

      {completedLocal ? (
        <div className="rounded-3xl border-2 border-emerald-950 bg-emerald-50 p-6 shadow-md">
          <div className="flex items-center gap-3 text-emerald-950">
            <CheckCircle2 className="h-9 w-9 shrink-0" aria-hidden="true" />
            <h2 className="text-2xl font-extrabold">{t.completedTitle}</h2>
          </div>
          <p className="mt-3 text-lg font-semibold leading-relaxed text-emerald-900">
            {t.completedBody}
          </p>
          <button
            type="button"
            onClick={onClearAndStartOver}
            className="mt-5 flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-950 bg-emerald-800 px-5 py-3 text-xl font-extrabold text-white hover:bg-emerald-900"
          >
            <RotateCcw className="h-6 w-6" aria-hidden="true" />
            <span>{t.startOverBtn}</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setCompletedLocal(true)}
            className="flex min-h-[68px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-950 bg-emerald-800 px-5 py-4 text-xl font-extrabold text-white shadow-md hover:bg-emerald-900 active:scale-[0.98]"
          >
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            <span>{t.completeBtn}</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-white px-5 py-3 text-lg font-extrabold text-slate-950 hover:bg-slate-100"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>{t.backBtn}</span>
          </button>
        </div>
      )}
    </section>
  );
}
