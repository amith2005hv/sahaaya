"use client";

import { Languages, ShieldCheck, Sparkles, Volume2 } from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type { Language, ScreenName } from "@/types/form";

interface HeaderBarProps {
  lang: Language;
  demoMode: boolean;
  screen: ScreenName;
  onToggleLanguage: () => void;
  onGoHome: () => void;
  onOpenPrivacy: () => void;
}

export function HeaderBar({
  lang,
  demoMode,
  screen,
  onToggleLanguage,
  onGoHome,
  onOpenPrivacy,
}: HeaderBarProps) {
  const t = UI_TEXT[lang];

  return (
    <header className="sticky top-0 z-20 border-b-2 border-slate-900 bg-white px-3 py-3 shadow-sm">
      <div className="mx-auto flex max-w-xl flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 rounded-xl px-2 py-1 text-left hover:bg-slate-100"
            aria-label="FormSaathi Home"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
              <Volume2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-xl font-extrabold leading-tight text-slate-950">
                {t.appName}
              </span>
              <span className="block text-xs font-bold uppercase tracking-wide text-emerald-900">
                {t.sampleBadge}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleLanguage}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-slate-900 bg-amber-300 px-4 py-2 text-base font-extrabold text-slate-950 shadow-sm active:scale-[0.98]"
            aria-label="Switch Language"
          >
            <Languages className="h-5 w-5" aria-hidden="true" />
            <span>{t.switchLanguage}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
              demoMode
                ? "border-blue-900 bg-blue-100 text-blue-950"
                : "border-emerald-900 bg-emerald-100 text-emerald-950"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {demoMode ? t.demoBadge : t.liveBadge}
          </span>

          {screen !== "privacy" && (
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border-2 border-slate-800 bg-slate-100 px-3 py-1 text-sm font-bold text-slate-950 hover:bg-slate-200"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-800" aria-hidden="true" />
              <span>{t.privacyNavButton}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
