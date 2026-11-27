"use client";

import {
  ArrowRight,
  FileCheck2,
  LockKeyhole,
  ShieldCheck,
  Volume2,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type { Language } from "@/types/form";

interface HomeScreenProps {
  lang: Language;
  onStart: () => void;
  onOpenPrivacy: () => void;
}

export function HomeScreen({ lang, onStart, onOpenPrivacy }: HomeScreenProps) {
  const t = UI_TEXT[lang];

  return (
    <section className="flex flex-col gap-6">
      <div className="rounded-3xl border-2 border-slate-900 bg-white p-6 shadow-md">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-900 bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-950">
          <span>{t.sampleBadge}</span>
        </div>

        <h1 className="text-3xl font-extrabold leading-snug text-slate-950 sm:text-4xl">
          {t.homeTitle}
        </h1>
        <p className="mt-3 text-xl font-medium leading-relaxed text-slate-800">
          {t.homeSubtitle}
        </p>

        <button
          type="button"
          onClick={onStart}
          className="mt-6 flex min-h-[68px] w-full items-center justify-center gap-3 rounded-2xl border-2 border-slate-950 bg-emerald-800 px-6 py-4 text-2xl font-extrabold text-white shadow-md transition hover:bg-emerald-900 active:scale-[0.98]"
        >
          <span>{t.startButton}</span>
          <ArrowRight className="h-8 w-8" aria-hidden="true" />
        </button>
      </div>

      <div className="rounded-3xl border-2 border-slate-900 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-xl font-extrabold text-slate-950">
          {t.howItWorksTitle}
        </h2>

        <ul className="flex flex-col gap-4">
          <li className="flex items-start gap-3 rounded-2xl border border-slate-300 bg-slate-50 p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-900 text-white">
              <Volume2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="text-lg font-semibold leading-snug text-slate-900">
              {t.rule1}
            </p>
          </li>

          <li className="flex items-start gap-3 rounded-2xl border border-slate-300 bg-slate-50 p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-800 text-white">
              <FileCheck2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="text-lg font-semibold leading-snug text-slate-900">
              {t.rule2}
            </p>
          </li>

          <li className="flex items-start gap-3 rounded-2xl border border-slate-300 bg-slate-50 p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
              <LockKeyhole className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="text-lg font-semibold leading-snug text-slate-900">
              {t.rule3}
            </p>
          </li>
        </ul>

        <button
          type="button"
          onClick={onOpenPrivacy}
          className="mt-5 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-slate-100 px-4 py-3 text-lg font-extrabold text-slate-950 hover:bg-slate-200"
        >
          <ShieldCheck className="h-6 w-6 text-emerald-900" aria-hidden="true" />
          <span>{t.privacyNavButton}</span>
        </button>
      </div>
    </section>
  );
}
