"use client";

import { useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { getUiText } from "@/lib/i18n";
import { tx } from "@/lib/lang";
import { displayAnswer } from "@/lib/reviewVoice";
import type { Language, SampleForm } from "@/types/form";

interface PrintScreenProps {
  lang: Language;
  form: SampleForm;
  answers: Record<string, string>;
  onBack: () => void;
}

export function PrintScreen({ lang, form, answers, onBack }: PrintScreenProps) {
  const t = getUiText(lang);
  const [reveal, setReveal] = useState(false);
  const hasPrivate = form.fields.some((f) => f.sensitive);
  const today = new Date().toLocaleDateString();

  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="no-print flex flex-col gap-3">
        <button type="button" onClick={onBack} className="btn btn-ghost btn-sm w-fit">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.printBack}
        </button>
        <h1 className="text-3xl font-extrabold text-[var(--navy-900)]">{t.printTitle}</h1>
        {hasPrivate && (
          <>
            <p className="text-[var(--ink-soft)]">{reveal ? "" : t.printMasked}</p>
            <label className="flex cursor-pointer items-center gap-3 text-lg font-semibold">
              <input
                type="checkbox"
                checked={reveal}
                onChange={(e) => setReveal(e.target.checked)}
                className="h-6 w-6"
              />
              {t.printReveal}
            </label>
          </>
        )}
        <button type="button" onClick={() => window.print()} className="btn btn-primary w-fit">
          <Printer className="h-5 w-5" aria-hidden="true" />
          {t.printNow}
        </button>
      </div>

      {/* The sheet below is the only thing that prints. */}
      <article className="print-area card relative overflow-hidden bg-white p-6 md:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <span className="-rotate-[28deg] select-none whitespace-nowrap text-3xl font-black uppercase tracking-widest text-slate-900/[0.07] md:text-4xl">
            {t.printWatermark}
          </span>
        </div>

        <div className="relative">
          <p className="mb-2 rounded border-2 border-dashed border-slate-500 p-2 text-center text-sm font-extrabold uppercase tracking-wide">
            {t.printWatermark}
          </p>
          <h2 className="text-2xl font-extrabold text-black">{form.title.en}</h2>
          {lang !== "en" && <p className="text-lg font-bold text-slate-700">{tx(form.title, lang)}</p>}

          <table className="mt-5 w-full border-collapse text-left">
            <tbody>
              {form.fields.map((field, i) => (
                <tr key={field.id} className="border-y border-slate-400 align-top">
                  <th className="w-1/2 py-2.5 pr-3 text-base font-bold text-slate-800">
                    {i + 1}. {field.label.en}
                    {lang !== "en" && <span className="block text-sm font-semibold text-slate-600">{tx(field.label, lang)}</span>}
                  </th>
                  <td className="break-words py-2.5 text-lg font-extrabold text-black">
                    {displayAnswer(field, answers[field.id] ?? "", lang, { reveal }) || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-10 grid grid-cols-2 gap-8 text-sm font-semibold text-slate-700">
            <div className="border-t-2 border-slate-800 pt-1">{t.printSign}</div>
            <div className="border-t-2 border-slate-800 pt-1">
              {t.printDate}: {today}
            </div>
          </div>
          <p className="mt-6 text-xs text-slate-600">{t.footerNote}</p>
        </div>
      </article>
    </section>
  );
}
