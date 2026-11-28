"use client";

import { Home, FileText, ShieldCheck, Languages } from "lucide-react";
import { LogoMark } from "@/components/Illustrations";
import { LANGUAGES } from "@/lib/lang";
import { getUiText } from "@/lib/i18n";
import type { Language, ScreenName } from "@/types/form";

interface HeaderBarProps {
  lang: Language;
  demoMode: boolean;
  hasSarvam: boolean;
  screen: ScreenName;
  textScale: number;
  onChangeLanguage: (lang: Language) => void;
  onChangeTextScale: (scale: number) => void;
  onNavigate: (screen: ScreenName) => void;
}

export function HeaderBar({
  lang,
  demoMode,
  hasSarvam,
  screen,
  textScale,
  onChangeLanguage,
  onChangeTextScale,
  onNavigate,
}: HeaderBarProps) {
  const t = getUiText(lang);

  const navItems: { key: ScreenName; label: string; icon: typeof Home }[] = [
    { key: "home", label: t.navHome, icon: Home },
    { key: "choose", label: t.navForms, icon: FileText },
    { key: "privacy", label: t.navPrivacy, icon: ShieldCheck },
  ];
  const activeKey: ScreenName =
    screen === "scan" || screen === "fill" || screen === "review" || screen === "print"
      ? "choose"
      : screen;

  return (
    <div className="no-print">
      {/* Practice-demo strip: always visible so nobody mistakes this for an official site */}
      <div
        role="note"
        className="bg-amber-100 px-4 py-2 text-center text-sm font-bold text-amber-950"
        style={{ borderBottom: "2px solid var(--amber-500)" }}
      >
        {t.practiceBanner}
      </div>

      {/* Utility strip */}
      <div className="bg-[var(--navy-900)] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-sm">
          <span className="flex flex-wrap items-center gap-2 font-semibold opacity-90">
            <span>{demoMode ? t.demoBadge : t.liveBadge}</span>
            <span className="rounded bg-white/15 px-2 py-0.5 text-xs">
              Sarvam voice: {hasSarvam ? "on" : "off"}
            </span>
          </span>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1" role="group" aria-label={t.textSizeLabel}>
              <span className="mr-1 hidden opacity-80 sm:inline">{t.textSizeLabel}</span>
              {[0, 1, 2].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChangeTextScale(s)}
                  aria-pressed={textScale === s}
                  aria-label={`${t.textSizeLabel} ${s + 1}`}
                  className={`h-8 w-8 rounded border font-bold ${
                    textScale === s
                      ? "border-white bg-white text-[var(--navy-900)]"
                      : "border-white/40 hover:bg-white/10"
                  }`}
                  style={{ fontSize: `${0.8 + s * 0.15}rem` }}
                >
                  A
                </button>
              ))}
            </div>
            <label className="flex items-center gap-1.5">
              <Languages className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">{t.langLabel}</span>
              <select
                value={lang}
                onChange={(e) => onChangeLanguage(e.target.value as Language)}
                className="rounded border border-white/40 bg-[var(--navy-800)] px-2 py-1 text-sm font-semibold text-white"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native}
                    {l.code !== "en" && l.code !== "kn" ? ` (${l.english})` : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Brand + navigation */}
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="flex items-center gap-3 rounded-lg text-left"
            aria-label="Sahaaya — home"
          >
            <LogoMark className="h-11 w-11 shrink-0" />
            <span>
              <span className="block text-xl font-extrabold leading-tight text-[var(--navy-900)]">
                Sahaaya <span className="font-bold text-[var(--amber-600)]">ಸಹಾಯ</span>
              </span>
              <span className="block text-xs font-semibold text-[var(--ink-soft)]">
                {t.brandTag}
              </span>
            </span>
          </button>

          <nav aria-label="Main" className="flex flex-wrap gap-1">
            {navItems.map(({ key, label, icon: Icon }) => {
              const active = activeKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onNavigate(key)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-sm font-bold ${
                    active
                      ? "bg-[var(--navy-700)] text-white"
                      : "text-[var(--navy-800)] hover:bg-[var(--navy-50)]"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>
    </div>
  );
}
