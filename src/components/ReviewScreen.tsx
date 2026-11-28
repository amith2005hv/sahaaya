"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mic,
  Pencil,
  Printer,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { fmt, getUiText } from "@/lib/i18n";
import { getLanguageMeta, tx } from "@/lib/lang";
import { extractFieldWithSimpleRules } from "@/lib/localExtract";
import { containsSensitivePII, validateFieldValue } from "@/lib/privacy";
import { answerSpeechText, displayAnswer } from "@/lib/reviewVoice";
import { listenWithFallback, type ListenPhase } from "@/lib/listen";
import { speakQuestion, stopAllSpeech, type SpeechErrorReason } from "@/lib/voice";
import type { AiEventRecord, FormField, Language, SampleForm } from "@/types/form";

interface ReviewScreenProps {
  lang: Language;
  form: SampleForm;
  answers: Record<string, string>;
  skippedFields: Record<string, boolean>;
  approved: boolean;
  hasSarvam: boolean;
  onChangeAnswer: (fieldId: string, value: string) => void;
  onRecordAiEvent: (event: AiEventRecord) => void;
  onApprove: () => void;
  onUnapprove: () => void;
  onOpenPrint: () => void;
  onBack: () => void;
}

type VoiceEdit =
  | { index: number; stage: "prompt" | "listening" | "working" }
  | { index: number; stage: "proposed"; heard: string; value: string };

export function ReviewScreen({
  lang,
  form,
  answers,
  approved,
  hasSarvam,
  onChangeAnswer,
  onRecordAiEvent,
  onApprove,
  onUnapprove,
  onOpenPrint,
  onBack,
}: ReviewScreenProps) {
  const t = getUiText(lang);
  const meta = getLanguageMeta(lang);

  const [reveal, setReveal] = useState(false);
  const [reading, setReading] = useState(false);
  const [readingIndex, setReadingIndex] = useState<number | null>(null);
  const [voiceEdit, setVoiceEdit] = useState<VoiceEdit | null>(null);
  const [voiceMsg, setVoiceMsg] = useState<string | null>(null);
  const [listenPhase, setListenPhase] = useState<ListenPhase | null>(null);
  const [typing, setTyping] = useState<{ index: number; value: string; error: boolean } | null>(null);

  const readToken = useRef(0);
  const stopMicRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      readToken.current += 1;
      stopMicRef.current?.();
      stopAllSpeech();
    };
  }, []);

  const problems = form.fields.filter((f) => !validateFieldValue(f, answers[f.id] ?? "").valid);
  const canApprove = problems.length === 0;

  async function speak(text: string, sensitive = false) {
    await speakQuestion({ text, lang, rate: 0.92, hasSarvam, sensitive });
  }

  async function handleReadAll() {
    if (reading) return;
    const token = ++readToken.current;
    setReading(true);
    for (let i = 0; i < form.fields.length; i++) {
      if (token !== readToken.current) break;
      setReadingIndex(i);
      const f = form.fields[i];
      await speak(answerSpeechText(f, answers[f.id] ?? "", lang, t), f.sensitive);
    }
    if (token === readToken.current) {
      setReading(false);
      setReadingIndex(null);
    }
  }

  function handleStopReading() {
    readToken.current += 1;
    stopAllSpeech();
    setReading(false);
    setReadingIndex(null);
  }

  function cancelVoiceEdit() {
    readToken.current += 1;
    stopMicRef.current?.();
    stopMicRef.current = null;
    stopAllSpeech();
    setVoiceEdit(null);
  }

  async function handleVoiceChange(index: number) {
    handleStopReading();
    const field = form.fields[index];
    if (field.sensitive) return;
    setVoiceMsg(null);
    setTyping(null);
    const token = ++readToken.current;
    setVoiceEdit({ index, stage: "prompt" });
    await speak(fmt(t.voiceChangeHint, { field: tx(field.label, lang) }));
    if (token !== readToken.current) return;
    setVoiceEdit({ index, stage: "listening" });

    // Server speech-to-text only with a Sarvam key; private fields never reach this code path.
    stopMicRef.current = listenWithFallback({
      browserLang: meta.stt,
      allowServer: hasSarvam && !field.sensitive,
      onPhase: setListenPhase,
      onTranscript: (heard) => void handleHeard(index, heard, token),
      onError: (reason) => {
        if (token === readToken.current) {
          setVoiceEdit(null);
          setVoiceMsg(voiceMessage(reason));
        }
      },
    });
  }

  function voiceMessage(reason: SpeechErrorReason): string {
    switch (reason) {
      case "denied":
        return t.micDenied;
      case "silence":
        return t.micSilence;
      case "audio-capture":
        return t.micCapture;
      case "rate-limited":
        return t.rateLimited;
      case "network":
      case "unsupported":
      case "use-chrome":
        return t.useChromeOrType;
      default:
        return t.micUnknown;
    }
  }

  async function handleHeard(index: number, heard: string, token: number) {
    if (token !== readToken.current) return;
    const field = form.fields[index];
    setVoiceEdit({ index, stage: "working" });

    let value = "";
    if (containsSensitivePII(heard)) {
      // Never forwarded: parse locally only, and do not echo digits.
      value = extractFieldWithSimpleRules(heard, { fieldId: field.id, fieldType: field.type, options: field.options }).value;
    } else {
      try {
        const res = await fetch("/api/assist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "extract",
            lang,
            fieldId: field.id,
            label: field.label.en,
            fieldType: field.type,
            sensitive: false,
            transcript: heard,
            options: field.options?.map((o) => ({ value: o.value, labelEn: o.label.en })),
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { demoMode?: boolean; extractedValue?: string };
          value = data.extractedValue ?? "";
          onRecordAiEvent({
            id: `${field.id}-review-${Date.now()}`,
            fieldId: field.id,
            fieldLabel: field.label.en,
            action: "extract",
            mode: data.demoMode ? "demo" : "live",
            summary: heard,
            timestamp: new Date().toLocaleTimeString(),
          });
        } else if (res.status === 429) {
          setVoiceMsg(t.rateLimited);
        }
      } catch {
        // use the local rules below
      }
      if (!value) {
        value = extractFieldWithSimpleRules(heard, { fieldId: field.id, fieldType: field.type, options: field.options }).value;
      }
    }
    if (token !== readToken.current) return;
    setVoiceEdit({ index, stage: "proposed", heard: containsSensitivePII(heard) ? "••••" : heard, value });
    const shown = displayAnswer(field, value, lang);
    if (shown) void speak(`${t.newAnswer} ${field.type === "tel" ? shown.split("").join(" ") : shown}`);
  }

  function applyVoiceEdit() {
    if (voiceEdit?.stage !== "proposed") return;
    const field = form.fields[voiceEdit.index];
    onChangeAnswer(field.id, voiceEdit.value);
    cancelVoiceEdit();
  }

  function startTyping(index: number) {
    handleStopReading();
    cancelVoiceEdit();
    setTyping({ index, value: answers[form.fields[index].id] ?? "", error: false });
  }

  function saveTyping() {
    if (!typing) return;
    const field = form.fields[typing.index];
    if (!validateFieldValue(field, typing.value).valid) {
      setTyping({ ...typing, error: true });
      return;
    }
    onChangeAnswer(field.id, typing.value.trim());
    setTyping(null);
  }

  function renderEditor(field: FormField) {
    if (!typing) return null;
    return (
      <div className="mt-3 flex flex-col gap-2">
        {field.type === "select" && field.options ? (
          <select
            value={typing.value}
            onChange={(e) => setTyping({ ...typing, value: e.target.value, error: false })}
            className="field-input"
            aria-label={field.label.en}
          >
            <option value="">{t.selectPh}</option>
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {tx(o.label, lang)}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            value={typing.value}
            onChange={(e) => setTyping({ ...typing, value: e.target.value, error: false })}
            inputMode={["tel", "number", "aadhaar", "bank_account", "otp"].includes(field.type) ? "numeric" : "text"}
            autoComplete="off"
            className="field-input"
            aria-label={field.label.en}
          />
        )}
        {typing.error && (
          <p role="alert" className="font-bold text-red-800">
            {tx(field.error, lang)}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={saveTyping} className="btn btn-primary btn-sm">
            <Check className="h-4 w-4" aria-hidden="true" />
            {t.applyBtn}
          </button>
          <button type="button" onClick={() => setTyping(null)} className="btn btn-ghost btn-sm">
            {t.discardBtn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-5">
      <div>
        <button type="button" onClick={onBack} className="btn btn-ghost btn-sm mb-3">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.backBtn}
        </button>
        <h1 className="text-3xl font-extrabold text-[var(--navy-900)]">{t.reviewTitle}</h1>
        <p className="mt-1 text-lg text-[var(--ink-soft)]">{t.reviewSub}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {reading ? (
          <button type="button" onClick={handleStopReading} className="btn btn-danger">
            <Square className="h-5 w-5" aria-hidden="true" />
            {t.stopReadingBtn}
          </button>
        ) : (
          <button type="button" onClick={() => void handleReadAll()} className="btn btn-primary">
            <Volume2 className="h-5 w-5" aria-hidden="true" />
            {t.readAllBtn}
          </button>
        )}
        {form.fields.some((f) => f.sensitive) && (
          <button type="button" onClick={() => setReveal((r) => !r)} className="btn btn-ghost">
            {reveal ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
            {reveal ? t.hideV : t.showV}
          </button>
        )}
      </div>
      {reading && (
        <p role="status" className="font-bold text-[var(--navy-700)]">
          {t.readingNow}
        </p>
      )}
      {voiceMsg && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 font-semibold text-amber-950">
          {voiceMsg}
        </p>
      )}

      <ol className="card divide-y divide-[var(--line)]">
        {form.fields.map((field, index) => {
          const raw = answers[field.id] ?? "";
          const shown = displayAnswer(field, raw, lang, { reveal });
          const valid = validateFieldValue(field, raw).valid;
          const isReadingNow = readingIndex === index;
          const ve = voiceEdit?.index === index ? voiceEdit : null;
          return (
            <li
              key={field.id}
              className={`p-4 ${isReadingNow ? "bg-amber-50" : ""}`}
              aria-current={isReadingNow ? "true" : undefined}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[var(--ink-soft)]">
                    {index + 1}. {tx(field.label, lang)}
                    {lang !== "en" && <span className="font-normal"> · {field.label.en}</span>}
                  </p>
                  <p className={`mt-0.5 break-words text-xl font-extrabold ${valid ? "text-[var(--ink)]" : "text-red-800"}`}>
                    {shown || <span className="flex items-center gap-1.5 text-red-800"><AlertCircle className="h-5 w-5" aria-hidden="true" />{t.notFilled}</span>}
                  </p>
                  {field.sensitive && raw && <p className="text-sm text-[var(--ink-soft)]">{t.privateNotRead}</p>}
                  {!valid && raw && <p className="text-sm font-bold text-red-800">{tx(field.error, lang)}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {!field.sensitive && (
                    <button type="button" onClick={() => void handleVoiceChange(index)} className="btn btn-ghost btn-sm">
                      <Mic className="h-4 w-4" aria-hidden="true" />
                      {t.changeVoiceBtn}
                    </button>
                  )}
                  <button type="button" onClick={() => startTyping(index)} className="btn btn-ghost btn-sm">
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    {t.editBtn}
                  </button>
                </div>
              </div>

              {ve && (
                <div className="mt-3 rounded-xl border-2 border-[var(--navy-600)] bg-[var(--navy-50)] p-3" role="status">
                  {ve.stage === "prompt" && <p className="font-bold">{fmt(t.voiceChangeHint, { field: tx(field.label, lang) })}</p>}
                  {ve.stage === "listening" && (
                    <p className="flex items-center gap-2 font-bold">
                      <Mic className="h-5 w-5 animate-pulse text-red-700" aria-hidden="true" />
                      {listenPhase === "recording" ? t.recordingNow : listenPhase === "sending" ? t.sendingAudio : t.listeningNow}
                    </p>
                  )}
                  {ve.stage === "working" && (
                    <p className="flex items-center gap-2 font-bold">
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                      {t.whatMeansLoading}
                    </p>
                  )}
                  {ve.stage === "proposed" && (
                    <>
                      <p className="text-sm">
                        <span className="font-bold">{t.heardLabel}</span> {ve.heard}
                      </p>
                      <p className="font-bold">{t.newAnswer}</p>
                      <p className="text-2xl font-extrabold">{displayAnswer(field, ve.value, lang) || "—"}</p>
                      {!validateFieldValue(field, ve.value).valid && (
                        <p role="alert" className="font-bold text-red-800">{tx(field.error, lang)}</p>
                      )}
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={applyVoiceEdit}
                          disabled={!validateFieldValue(field, ve.value).valid}
                          className="btn btn-primary btn-sm"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          {t.applyBtn}
                        </button>
                        <button type="button" onClick={() => void handleVoiceChange(index)} className="btn btn-ghost btn-sm">
                          <Mic className="h-4 w-4" aria-hidden="true" />
                          {t.confirmChange}
                        </button>
                      </div>
                    </>
                  )}
                  {ve.stage !== "proposed" && (
                    <button type="button" onClick={cancelVoiceEdit} className="btn btn-ghost btn-sm mt-2">
                      <X className="h-4 w-4" aria-hidden="true" />
                      {t.discardBtn}
                    </button>
                  )}
                  {ve.stage === "proposed" && (
                    <button type="button" onClick={cancelVoiceEdit} className="mt-2 text-sm font-bold underline">
                      {t.discardBtn}
                    </button>
                  )}
                </div>
              )}

              {typing?.index === index && renderEditor(field)}
            </li>
          );
        })}
      </ol>

      {/* Approval gate */}
      <div className={`card overflow-hidden ${approved ? "border-green-700" : ""}`}>
        <div className="card-head">{t.approveTitle}</div>
        <div className="flex flex-col gap-3 p-5">
          {!canApprove && (
            <p role="alert" className="flex items-start gap-2 font-bold text-red-800">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              {t.needApprove}
            </p>
          )}
          {!approved && <p className="text-lg">{t.approveBody}</p>}
          {approved ? (
            <>
              <p className="flex items-center gap-2 text-xl font-extrabold text-green-800" role="status">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                {t.approvedBadge}
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={onOpenPrint} className="btn btn-primary">
                  <Printer className="h-5 w-5" aria-hidden="true" />
                  {t.openPrintBtn}
                </button>
                <button type="button" onClick={onUnapprove} className="btn btn-ghost">
                  {t.undoApprove}
                </button>
              </div>
            </>
          ) : (
            <button type="button" onClick={onApprove} disabled={!canApprove} className="btn btn-accent min-h-[60px] text-lg">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              {t.approveBtn}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
