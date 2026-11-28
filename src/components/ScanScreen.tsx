"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Camera, CheckCircle2, Loader2, ScanLine } from "lucide-react";
import { getUiText } from "@/lib/i18n";
import { resizeImageToBase64 } from "@/lib/imageResize";
import { tx } from "@/lib/lang";
import type { Language, SampleForm } from "@/types/form";

interface ScanScreenProps {
  lang: Language;
  onUseForm: (form: SampleForm) => void;
  onRecordScan: (mode: "demo" | "live") => void;
  onBack: () => void;
}

export function ScanScreen({ lang, onUseForm, onRecordScan, onBack }: ScanScreenProps) {
  const t = getUiText(lang);
  const fileRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [confirmedBlank, setConfirmedBlank] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ form: SampleForm; demo: boolean } | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setError(null);
    setResult(null);
    setFile(picked);
    setPreviewUrl(URL.createObjectURL(picked));
  }

  async function handleRead() {
    if (!file) return;
    if (!confirmedBlank) {
      setError(t.scanNeedConfirm);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data, mimeType } = await resizeImageToBase64(file);
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: data, mimeType, lang, confirmedBlank: true }),
      });
      if (res.status === 429) {
        setError(t.rateLimited);
        return;
      }
      if (res.status === 413) {
        setError(t.scanTooBig);
        return;
      }
      if (!res.ok) {
        setError(t.scanErr);
        return;
      }
      const json = (await res.json()) as { demo?: boolean; form?: SampleForm };
      if (!json.form) {
        setError(t.scanErr);
        return;
      }
      onRecordScan(json.demo ? "demo" : "live");
      setResult({ form: json.form, demo: Boolean(json.demo) });
    } catch {
      setError(t.scanErr);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setFile(null);
    setPreviewUrl(null);
    setResult(null);
    setConfirmedBlank(false);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-5">
      <div>
        <button type="button" onClick={onBack} className="btn btn-ghost btn-sm mb-3">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.backBtn}
        </button>
        <h1 className="text-3xl font-extrabold text-[var(--navy-900)]">{t.scanTitle}</h1>
        <p className="mt-1 text-lg text-[var(--ink-soft)]">{t.scanIntro}</p>
      </div>

      <div
        role="alert"
        className="flex items-start gap-3 rounded-xl border-2 border-amber-500 bg-amber-50 p-4 text-amber-950"
      >
        <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
        <p className="font-semibold">{t.scanWarn}</p>
      </div>

      {!result && (
        <div className="card flex flex-col gap-4 p-5">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={handlePick}
            className="sr-only"
            id="scan-file"
          />
          <label htmlFor="scan-file" className="btn btn-ghost cursor-pointer">
            <Camera className="h-5 w-5" aria-hidden="true" />
            {t.scanPick}
          </label>

          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt=""
              className="max-h-72 w-full rounded-lg border border-[var(--line)] object-contain"
            />
          )}

          <label className="flex cursor-pointer items-start gap-3 text-lg font-semibold">
            <input
              type="checkbox"
              checked={confirmedBlank}
              onChange={(e) => setConfirmedBlank(e.target.checked)}
              className="mt-1.5 h-6 w-6 shrink-0"
            />
            {t.scanConfirmBlank}
          </label>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 font-semibold text-red-800">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={handleRead}
            disabled={!file || busy}
            className="btn btn-primary"
          >
            {busy ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                {t.scanReading}
              </>
            ) : (
              <>
                <ScanLine className="h-5 w-5" aria-hidden="true" />
                {t.scanBtn}
              </>
            )}
          </button>
        </div>
      )}

      {result && (
        <div className="card overflow-hidden">
          <div
            className={`flex items-start gap-3 p-4 font-bold ${
              result.demo ? "bg-amber-100 text-amber-950" : "bg-green-50 text-green-900"
            }`}
            role="status"
          >
            {result.demo ? (
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            )}
            <p>{result.demo ? t.scanDemoLabel : t.scanLiveLabel}</p>
          </div>
          <ol className="divide-y divide-[var(--line)]">
            {result.form.fields.map((f, i) => (
              <li key={f.id} className="flex items-start gap-3 px-5 py-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--navy-100)] text-sm font-extrabold text-[var(--navy-800)]">
                  {i + 1}
                </span>
                <div>
                  <p className="font-bold text-[var(--navy-900)]">{tx(f.label, lang)}</p>
                  <p className="text-[var(--ink-soft)]">{tx(f.question, lang)}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-3 p-5">
            <button type="button" onClick={() => onUseForm(result.form)} className="btn btn-primary">
              {t.scanUse}
            </button>
            <button type="button" onClick={reset} className="btn btn-ghost">
              {t.scanAgain}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
