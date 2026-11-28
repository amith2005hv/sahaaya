"use client";

import { useState } from "react";
import { ArrowLeft, BookmarkX, Database, Eraser, Lock, MonitorSmartphone, Trash2 } from "lucide-react";
import { ShieldArt } from "@/components/Illustrations";
import { Photo } from "@/components/Photo";
import { getUiText } from "@/lib/i18n";
import { tx } from "@/lib/lang";
import { MEMORY_KEYS, type MemoryConsent, type MemoryState } from "@/lib/memory";
import { maskSensitiveValue } from "@/lib/privacy";
import type { AiEventRecord, Language, MemoryKey, SampleForm } from "@/types/form";

interface PrivacyScreenProps {
  lang: Language;
  activeForm: SampleForm | null;
  answers: Record<string, string>;
  aiEvents: AiEventRecord[];
  memory: MemoryState;
  onDeleteMemoryKey: (key: MemoryKey) => void;
  onDeleteAllMemory: () => void;
  onSetConsent: (consent: MemoryConsent) => void;
  onWipeAll: () => void;
  onBack: () => void;
}

export function PrivacyScreen({
  lang,
  activeForm,
  answers,
  aiEvents,
  memory,
  onDeleteMemoryKey,
  onDeleteAllMemory,
  onSetConsent,
  onWipeAll,
  onBack,
}: PrivacyScreenProps) {
  const t = getUiText(lang);
  const [toast, setToast] = useState<string | null>(null);

  const memLabel: Record<MemoryKey, string> = {
    name: t.memName,
    village: t.memVillage,
    family: t.memFamily,
  };
  const savedKeys = MEMORY_KEYS.filter((k) => memory.values[k]);
  const screenRows = activeForm
    ? activeForm.fields.filter((f) => (answers[f.id] ?? "").trim())
    : [];

  function flash(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 3000);
  }

  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-5">
      <div>
        <button type="button" onClick={onBack} className="btn btn-ghost btn-sm mb-3">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.backBtn}
        </button>
        <div className="flex items-center gap-4">
          <Photo slot="privacy" className="hidden h-24 w-24 shrink-0 rounded-full sm:block" fallback={<ShieldArt className="hidden h-24 w-24 shrink-0 sm:block" />} />
          <div>
            <h1 className="text-3xl font-extrabold text-[var(--navy-900)]">{t.privTitle}</h1>
            <p className="mt-1 text-lg text-[var(--ink-soft)]">{t.privSub}</p>
          </div>
        </div>
      </div>

      {toast && (
        <p role="status" className="rounded-lg bg-green-50 p-3 font-bold text-green-900">
          {toast}
        </p>
      )}

      {/* Saved memory */}
      <div className="card overflow-hidden">
        <div className="card-head flex items-center gap-2">
          <BookmarkX className="h-5 w-5" aria-hidden="true" />
          {t.memTitle}
        </div>
        <div className="flex flex-col gap-3 p-5">
          <p className="font-semibold">
            {memory.consent === "granted" ? t.memConsentYes : t.memConsentNo}
          </p>
          <p className="text-sm text-[var(--ink-soft)]">{t.memOnly}</p>

          {savedKeys.length === 0 ? (
            <p className="rounded-lg bg-[var(--navy-50)] p-3 font-semibold">{t.memEmpty}</p>
          ) : (
            <ul className="divide-y divide-[var(--line)] rounded-lg border border-[var(--line)]">
              {savedKeys.map((key) => (
                <li key={key} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div>
                    <p className="text-sm font-bold text-[var(--ink-soft)]">{memLabel[key]}</p>
                    <p className="text-xl font-extrabold">{memory.values[key]}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteMemoryKey(key);
                      flash(t.memDeleted);
                    }}
                    className="btn btn-danger btn-sm"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    {t.memDelete}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap gap-2">
            {savedKeys.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onDeleteAllMemory();
                  flash(t.memDeleted);
                }}
                className="btn btn-danger btn-sm"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {t.memDeleteAll}
              </button>
            )}
            {memory.consent === "granted" ? (
              <button type="button" onClick={() => onSetConsent("declined")} className="btn btn-ghost btn-sm">
                {t.memStop}
              </button>
            ) : (
              <button type="button" onClick={() => onSetConsent("granted")} className="btn btn-ghost btn-sm">
                {t.memAllow}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="card p-5">
          <p className="mb-1 flex items-center gap-2 font-extrabold text-[var(--navy-900)]">
            <Database className="h-5 w-5" aria-hidden="true" />
            {t.serverTitle}
          </p>
          <p className="text-lg font-bold text-green-800">{t.serverNone}</p>
        </div>
        <div className="card p-5">
          <p className="mb-1 flex items-center gap-2 font-extrabold text-[var(--navy-900)]">
            <Lock className="h-5 w-5" aria-hidden="true" />
            {t.neverTitle}
          </p>
          <p>{t.neverBody}</p>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="card-head">{t.aiTitle}</div>
        <div className="p-5">
          {aiEvents.length === 0 ? (
            <p>{t.aiNone}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {aiEvents.map((ev) => (
                <li key={ev.id} className="rounded-lg bg-[var(--navy-50)] p-3 text-sm">
                  <span className="font-bold">{ev.fieldLabel}</span> · {ev.action} ·{" "}
                  <span className="chip bg-white">{ev.mode}</span>
                  <br />
                  <span className="text-[var(--ink-soft)]">{ev.summary}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="card-head flex items-center gap-2">
          <MonitorSmartphone className="h-5 w-5" aria-hidden="true" />
          {t.screenTitle}
        </div>
        <div className="p-5">
          {screenRows.length === 0 ? (
            <p>{t.screenNone}</p>
          ) : (
            <dl className="flex flex-col gap-2">
              {screenRows.map((f) => (
                <div key={f.id} className="flex flex-wrap justify-between gap-2 border-b border-[var(--line)] pb-2">
                  <dt className="font-bold text-[var(--ink-soft)]">{tx(f.label, lang)}</dt>
                  <dd className="font-extrabold">
                    {f.sensitive ? maskSensitiveValue(answers[f.id], f.type) : answers[f.id]}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <button
            type="button"
            onClick={() => {
              onWipeAll();
              flash(t.wipedToast);
            }}
            className="btn btn-danger mt-4"
          >
            <Eraser className="h-5 w-5" aria-hidden="true" />
            {t.wipeBtn}
          </button>
        </div>
      </div>
    </section>
  );
}
