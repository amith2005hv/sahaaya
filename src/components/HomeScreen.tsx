"use client";

import { Camera, ClipboardCheck, Ear, Lock, Mic, Printer, ScrollText, UserCheck } from "lucide-react";
import { HeroScene, ShieldArt } from "@/components/Illustrations";
import { Photo } from "@/components/Photo";
import { getUiText } from "@/lib/i18n";
import type { Language } from "@/types/form";

interface HomeScreenProps {
  lang: Language;
  onStart: () => void;
  onScan: () => void;
}

export function HomeScreen({ lang, onStart, onScan }: HomeScreenProps) {
  const t = getUiText(lang);
  const steps = [
    { icon: Ear, title: t.how1T, body: t.how1D },
    { icon: Mic, title: t.how2T, body: t.how2D },
    { icon: ClipboardCheck, title: t.how3T, body: t.how3D },
    { icon: Printer, title: t.how4T, body: t.how4D },
  ];
  const promises = [
    { icon: ScrollText, text: t.promise1 },
    { icon: Lock, text: t.promise2 },
    { icon: UserCheck, text: t.promise3 },
  ];

  return (
    <div className="flex flex-col gap-8">
      <section className="card grid items-center gap-6 overflow-hidden p-5 md:grid-cols-2 md:p-8">
        <div className="flex flex-col gap-4">
          <h1 className="text-3xl font-extrabold leading-tight text-[var(--navy-900)] md:text-4xl">
            {t.heroTitle}
          </h1>
          <p className="text-lg text-[var(--ink-soft)]">{t.heroSubtitle}</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={onStart} className="btn btn-primary min-h-[60px] px-7 text-xl">
              <Mic className="h-6 w-6" aria-hidden="true" />
              {t.startBtn}
            </button>
            <button type="button" onClick={onScan} className="btn btn-ghost min-h-[60px]">
              <Camera className="h-5 w-5" aria-hidden="true" />
              {t.scanBtn}
            </button>
          </div>
        </div>
        <Photo slot="hero" className="aspect-[4/3] w-full rounded-2xl" fallback={<HeroScene className="h-auto w-full rounded-2xl" />} />
      </section>

      <section aria-labelledby="how-title">
        <h2 id="how-title" className="mb-3 text-2xl font-extrabold text-[var(--navy-900)]">
          {t.howTitle}
        </h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="card flex flex-col gap-2 p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--navy-100)] text-[var(--navy-700)]">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="text-sm font-extrabold text-[var(--amber-600)]">{i + 1}</span>
              </div>
              <h3 className="text-lg font-extrabold text-[var(--navy-900)]">{title}</h3>
              <p className="text-[var(--ink-soft)]">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card grid items-center gap-6 p-5 md:grid-cols-[160px_1fr] md:p-8">
        <Photo slot="privacy" className="mx-auto h-36 w-36 rounded-full" fallback={<ShieldArt className="mx-auto h-36 w-36" />} />
        <div>
          <h2 className="mb-3 text-2xl font-extrabold text-[var(--navy-900)]">{t.promiseTitle}</h2>
          <ul className="flex flex-col gap-3">
            {promises.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-lg">
                <Icon className="mt-1 h-5 w-5 shrink-0 text-[var(--navy-700)]" aria-hidden="true" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
