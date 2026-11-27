"use client";

import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  DatabaseZap,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import { maskSensitiveValue } from "@/lib/privacy";
import type {
  AiEventRecord,
  Language,
  SampleForm,
} from "@/types/form";

interface PrivacyScreenProps {
  lang: Language;
  activeForm: SampleForm | null;
  answers: Record<string, string>;
  aiEvents: AiEventRecord[];
  onWipeAll: () => void;
  onBack: () => void;
}

export function PrivacyScreen({
  lang,
  activeForm,
  answers,
  aiEvents,
  onWipeAll,
  onBack,
}: PrivacyScreenProps) {
  const t = UI_TEXT[lang];
  const [wipedNotice, setWipedNotice] = useState(false);

  const filledEntries = activeForm
    ? activeForm.fields
        .filter((f) => Boolean(answers[f.id]?.trim()))
        .map((f) => ({
          id: f.id,
          label: f.englishLabel,
          value: f.sensitive
            ? maskSensitiveValue(answers[f.id], f.type)
            : answers[f.id],
          sensitive: f.sensitive,
        }))
    : [];

  function handleWipe() {
    onWipeAll();
    setWipedNotice(true);
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="rounded-3xl border-2 border-slate-900 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-900 text-white">
            <ShieldCheck className="h-7 w-7" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-950 sm:text-3xl">
              {t.privacyTitle}
            </h1>
          </div>
        </div>
        <p className="mt-3 text-lg font-medium text-slate-800">
          {t.privacySubtitle}
        </p>
      </div>

      {/* 1. Saved on Server / Database */}
      <div className="rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
          <DatabaseZap className="h-5 w-5 text-slate-700" aria-hidden="true" />
          <span>{t.savedServerTitle}</span>
        </h2>
        <p className="mt-2 rounded-xl bg-slate-100 p-3 text-lg font-bold text-emerald-950">
          {t.savedServerNone}
        </p>
      </div>

      {/* 2. Hard Blocked Sensitive Fields */}
      <div className="rounded-2xl border-2 border-emerald-900 bg-emerald-50 p-4 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-emerald-950">
          <LockKeyhole className="h-5 w-5" aria-hidden="true" />
          <span>{t.neverSentTitle}</span>
        </h2>
        <p className="mt-2 text-lg font-semibold leading-relaxed text-emerald-900">
          {t.neverSentBody}
        </p>
      </div>

      {/* 3. Non-sensitive AI interactions */}
      <div className="rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
          <Sparkles className="h-5 w-5 text-blue-800" aria-hidden="true" />
          <span>{t.aiLogTitle}</span>
        </h2>
        {aiEvents.length === 0 ? (
          <p className="mt-2 rounded-xl bg-slate-100 p-3 text-base font-bold text-slate-700">
            {t.aiLogNone}
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {aiEvents.map((ev) => (
              <li
                key={ev.id}
                className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-base"
              >
                <span className="font-extrabold text-slate-950">
                  {ev.fieldLabel}
                </span>{" "}
                <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-950">
                  {ev.mode === "demo" ? "Demo Local" : "Gemini"}
                </span>
                <p className="mt-1 font-semibold text-slate-800">
                  {ev.summary}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 4. Temporary In-Browser Screen Memory */}
      <div className="rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-sm">
        <h2 className="text-lg font-extrabold text-slate-950">
          {t.screenMemoryTitle}
        </h2>
        {filledEntries.length === 0 ? (
          <p className="mt-2 rounded-xl bg-slate-100 p-3 text-base font-bold text-slate-700">
            {t.screenMemoryNone}
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {filledEntries.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-300 bg-slate-50 p-3"
              >
                <span className="text-base font-bold text-slate-800">
                  {item.label}
                </span>
                <span className="text-lg font-extrabold text-slate-950">
                  {item.value}
                </span>
              </li>
            ))}
          </ul>
        )}

        {wipedNotice && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-900 bg-emerald-100 p-3 text-base font-extrabold text-emerald-950">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t.wipedToast}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleWipe}
          className="mt-4 flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-red-950 bg-red-700 px-5 py-3 text-xl font-extrabold text-white shadow-sm hover:bg-red-800 active:scale-[0.98]"
        >
          <Trash2 className="h-6 w-6" aria-hidden="true" />
          <span>{t.wipeAllBtn}</span>
        </button>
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
