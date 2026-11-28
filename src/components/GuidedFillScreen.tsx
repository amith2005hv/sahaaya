"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Check,
  Eye,
  EyeOff,
  HelpCircle,
  Keyboard,
  Loader2,
  LockKeyhole,
  Mic,
  RotateCw,
  ShieldAlert,
  SkipForward,
  Square,
  Volume2,
  Gauge,
} from "lucide-react";
import { fmt, getUiText } from "@/lib/i18n";
import { getLanguageMeta, tx } from "@/lib/lang";
import { explainFieldLocally, extractFieldWithSimpleRules, parseDigitsOnDevice } from "@/lib/localExtract";
import { listenWithFallback, type ListenPhase } from "@/lib/listen";
import { sanitizeMemoryValue, type MemoryConsent, type MemoryState } from "@/lib/memory";
import { containsSensitivePII, maskSensitiveValue, validateFieldValue } from "@/lib/privacy";
import {
  isBrowserSpeechRecognitionSupported,
  speakQuestion,
  stopAllSpeech,
  type SpeakSource,
  type SpeechErrorReason,
} from "@/lib/voice";
import type { AiEventRecord, FormField, Language, MemoryKey, SampleForm } from "@/types/form";

type Stage = "explain" | "ask" | "listen" | "extract" | "validate" | "confirm";
type SensitiveChoice = "ask" | "voice" | "manual";

interface GuidedFillScreenProps {
  lang: Language;
  form: SampleForm;
  stepIndex: number;
  answers: Record<string, string>;
  skippedFields: Record<string, boolean>;
  demoMode: boolean;
  hasSarvam: boolean;
  memory: MemoryState;
  onChangeAnswer: (fieldId: string, value: string) => void;
  onMarkSkipped: (fieldId: string, skipped: boolean) => void;
  onRecordAiEvent: (event: AiEventRecord) => void;
  onMemoryConsent: (consent: MemoryConsent) => void;
  onMemorySave: (key: MemoryKey, value: string) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

/** Remount this component (key) whenever the question changes: all state starts fresh. */
export function GuidedFillScreen({
  lang,
  form,
  stepIndex,
  answers,
  skippedFields,
  demoMode,
  hasSarvam,
  memory,
  onChangeAnswer,
  onMarkSkipped,
  onRecordAiEvent,
  onMemoryConsent,
  onMemorySave,
  onPrevStep,
  onNextStep,
}: GuidedFillScreenProps) {
  const t = getUiText(lang);
  const meta = getLanguageMeta(lang);
  const field: FormField = form.fields[stepIndex];
  const currentValue = answers[field.id] ?? "";
  const isSkipped = Boolean(skippedFields[field.id]);
  const hasExisting = Boolean(currentValue.trim());

  const [stage, setStage] = useState<Stage>(hasExisting ? "confirm" : "ask");
  const [pendingConfirm, setPendingConfirm] = useState(hasExisting);
  const [sensitiveChoice, setSensitiveChoice] = useState<SensitiveChoice>(
    field.sensitive ? (hasExisting || isSkipped ? "manual" : "ask") : "ask"
  );
  const [askMemory, setAskMemory] = useState(false);
  const [fromMemory, setFromMemory] = useState(false);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakSource, setSpeakSource] = useState<SpeakSource>("none");
  const [slowMode, setSlowMode] = useState(false);
  const [noVoice, setNoVoice] = useState(false);

  const [meaning, setMeaning] = useState<string | null>(null);
  const [meaningLoading, setMeaningLoading] = useState(false);

  const [isListening, setIsListening] = useState(false);
  const [listenPhase, setListenPhase] = useState<ListenPhase | null>(null);
  const [usedServerVoice, setUsedServerVoice] = useState(false);
  const [micError, setMicError] = useState<SpeechErrorReason | null>(null);
  const [micSupported, setMicSupported] = useState<boolean | null>(null);
  const [heardText, setHeardText] = useState("");
  const [showError, setShowError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showSensitive, setShowSensitive] = useState(false);
  const stopListeningRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setMicSupported(isBrowserSpeechRecognitionSupported());
    return () => {
      stopListeningRef.current?.();
      stopAllSpeech();
    };
  }, []);

  const savedForField =
    field.memoryKey && memory.consent === "granted" && !field.sensitive
      ? memory.values[field.memoryKey]
      : undefined;

  const progressPercent = Math.round(((stepIndex + 1) / form.fields.length) * 100);
  const isLastStep = stepIndex === form.fields.length - 1;
  const questionText = tx(field.question, lang);
  const hintText = tx(field.hint, lang);

  function speechText() {
    return `${hintText}. ${questionText}`;
  }

  async function playSpeech(text: string, slow: boolean) {
    if (isListening) {
      stopListeningRef.current?.();
      stopListeningRef.current = null;
      setIsListening(false);
    }
    setNoVoice(false);
    await speakQuestion({
      text,
      lang,
      rate: slow ? 0.72 : 0.95,
      hasSarvam,
      sensitive: field.sensitive,
      onStart: (source) => {
        setSpeakSource(source);
        setIsSpeaking(true);
      },
      onEnd: () => setIsSpeaking(false),
      onNoVoice: () => {
        if (!hasSarvam) setNoVoice(true);
      },
    });
  }

  function handleSlower() {
    const next = !slowMode;
    setSlowMode(next);
    void playSpeech(speechText(), next);
  }

  async function handleWhatMeans() {
    setStage("explain");
    setMeaningLoading(true);
    const localText = explainFieldLocally({ hint: hintText, why: field.why ? tx(field.why, lang) : undefined });

    if (!field.sensitive) {
      try {
        const res = await fetch("/api/assist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "explain",
            lang,
            fieldId: field.id,
            label: field.label.en,
            question: questionText,
            hint: hintText,
            sensitive: false,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { demoMode?: boolean; explanation?: string };
          if (data.explanation) {
            setMeaning(data.explanation);
            onRecordAiEvent({
              id: `${field.id}-explain-${Date.now()}`,
              fieldId: field.id,
              fieldLabel: field.label.en,
              action: "explain",
              mode: "live",
              summary: "Asked: What does this mean?",
              timestamp: new Date().toLocaleTimeString(),
            });
            setMeaningLoading(false);
            return;
          }
        } else if (res.status === 429) {
          setNotice(t.rateLimited);
        }
      } catch {
        // fall back to the built-in explanation
      }
    }
    setMeaning(localText);
    setMeaningLoading(false);
  }

  function applyValue(value: string, fromSaved = false) {
    onMarkSkipped(field.id, false);
    onChangeAnswer(field.id, value);
    setFromMemory(fromSaved);
    setStage("validate");
    if (!validateFieldValue(field, value).valid) {
      setShowError(true);
      setPendingConfirm(false);
      return;
    }
    setShowError(false);
    setPendingConfirm(true);
    setStage("confirm");
  }

  async function processTranscript(transcript: string, fallbackValue?: string) {
    setShowError(false);
    setMicError(null);
    setStage("extract");

    // Private fields: digits are read on this device only, masked, never sent anywhere.
    if (field.sensitive) {
      const digits = parseDigitsOnDevice(transcript);
      setHeardText(digits ? maskSensitiveValue(digits, field.type) : "••••");
      applyValue(digits);
      return;
    }

    setHeardText(transcript);

    if (containsSensitivePII(transcript)) {
      setNotice(t.localBody);
      applyValue(fallbackValue || parseDigitsOnDevice(transcript));
      return;
    }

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
          transcript,
          options: field.options?.map((o) => ({ value: o.value, labelEn: o.label.en })),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { demoMode?: boolean; extractedValue?: string };
        const value = fallbackValue && data.demoMode ? fallbackValue : data.extractedValue || fallbackValue || transcript;
        onRecordAiEvent({
          id: `${field.id}-extract-${Date.now()}`,
          fieldId: field.id,
          fieldLabel: field.label.en,
          action: "extract",
          mode: data.demoMode ? "demo" : "live",
          summary: transcript,
          timestamp: new Date().toLocaleTimeString(),
        });
        applyValue(value);
        return;
      }
      if (res.status === 429) setNotice(t.rateLimited);
    } catch {
      // fall back to local rules
    }

    const local = extractFieldWithSimpleRules(transcript, {
      fieldId: field.id,
      fieldType: field.type,
      options: field.options,
    });
    applyValue(fallbackValue || local.value);
  }

  function handleMic() {
    if (micSupported === false && !(hasSarvam && !field.sensitive)) return;
    if (field.sensitive && sensitiveChoice !== "voice") return;

    if (isListening) {
      stopListeningRef.current?.();
      stopListeningRef.current = null;
      setIsListening(false);
      return;
    }

    stopAllSpeech();
    setIsSpeaking(false);
    setShowError(false);
    setMicError(null);
    setNotice(null);
    setPendingConfirm(false);
    setStage("listen");
    setIsListening(true);

    setUsedServerVoice(false);
    // Server speech-to-text is allowed only with a Sarvam key and NEVER for private fields.
    stopListeningRef.current = listenWithFallback({
      browserLang: meta.stt,
      allowServer: hasSarvam && !field.sensitive,
      onPhase: (phase) => {
        setListenPhase(phase);
        setIsListening(phase !== null);
      },
      onTranscript: (transcript, source) => {
        if (source === "server") {
          setUsedServerVoice(true);
          onRecordAiEvent({
            id: `${field.id}-sarvam-stt-${Date.now()}`,
            fieldId: field.id,
            fieldLabel: field.label.en,
            action: "speech",
            mode: "live",
            summary: "Audio sent to Sarvam speech-to-text (not a private field)",
            timestamp: new Date().toLocaleTimeString(),
          });
        }
        void processTranscript(transcript);
      },
      onError: (reason) => {
        setMicError(reason);
        setIsListening(false);
      },
    });
  }

  function micErrorMessage(reason: SpeechErrorReason): string {
    switch (reason) {
      case "denied":
        return t.micDenied;
      case "silence":
        return t.micSilence;
      case "audio-capture":
        return t.micCapture;
      case "network":
        return t.micNetwork;
      case "unsupported":
      case "use-chrome":
        return t.useChromeOrType;
      case "rate-limited":
        return t.rateLimited;
      default:
        return t.micUnknown;
    }
  }

  function handleContinue() {
    if (field.sensitive && isSkipped && !currentValue.trim()) {
      onNextStep();
      return;
    }
    setStage("validate");
    if (!validateFieldValue(field, currentValue).valid) {
      setShowError(true);
      setPendingConfirm(false);
      return;
    }
    setShowError(false);
    onMarkSkipped(field.id, false);

    if (field.memoryKey && !field.sensitive && currentValue.trim()) {
      if (memory.consent === "unknown" && sanitizeMemoryValue(field.memoryKey, currentValue)) {
        setAskMemory(true); // ask permission before anything is remembered
        return;
      }
      if (memory.consent === "granted") onMemorySave(field.memoryKey, currentValue);
    }
    onNextStep();
  }

  function handleMemoryChoice(consent: MemoryConsent) {
    onMemoryConsent(consent);
    if (consent === "granted" && field.memoryKey) onMemorySave(field.memoryKey, currentValue);
    setAskMemory(false);
    onNextStep();
  }

  function handleLeaveForLater() {
    onChangeAnswer(field.id, "");
    onMarkSkipped(field.id, true);
    setShowError(false);
    setPendingConfirm(false);
    onNextStep();
  }

  function displayValue(): string {
    if (!currentValue) return "—";
    if (field.sensitive) return showSensitive ? currentValue : maskSensitiveValue(currentValue, field.type);
    if (field.type === "select" && field.options) {
      const opt = field.options.find((o) => o.value === currentValue);
      if (opt) return tx(opt.label, lang);
    }
    return currentValue;
  }

  const sourceLabel =
    speakSource === "sarvam-cache" || speakSource === "sarvam-live" ? "Sarvam" : "Browser";
  const flow: { key: Stage; label: string }[] = [
    { key: "explain", label: t.flowExplain },
    { key: "ask", label: t.flowAsk },
    { key: "listen", label: t.flowListen },
    { key: "extract", label: t.flowExtract },
    { key: "validate", label: t.flowValidate },
    { key: "confirm", label: t.flowConfirm },
  ];
  const sensitiveGate = field.sensitive && sensitiveChoice !== "voice";

  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-5">
      {/* Progress */}
      <div className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[var(--navy-900)]">
          <span>{tx(form.title, lang)}</span>
          <span className="chip bg-[var(--navy-700)] text-white">
            {fmt(t.stepOf, { n: stepIndex + 1, total: form.fields.length })}
          </span>
        </div>
        <div
          className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[var(--navy-100)]"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full bg-[var(--navy-600)] transition-all" style={{ width: `${progressPercent}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5" aria-hidden="true">
          {flow.map((s) => (
            <span
              key={s.key}
              className={`chip ${stage === s.key ? "bg-[var(--navy-700)] text-white" : "bg-[var(--navy-50)] text-[var(--ink-soft)]"}`}
            >
              {s.label}
            </span>
          ))}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="card-head flex flex-wrap items-center justify-between gap-2">
          <span>{field.label.en}</span>
          <span className="flex gap-2">
            {isSkipped && !currentValue && <span className="chip bg-slate-200 text-slate-800">{t.laterBadge}</span>}
            {field.required && <span className="chip bg-amber-100 text-amber-950">{t.requiredBadge}</span>}
          </span>
        </div>

        <div className="flex flex-col gap-4 p-5">
          <h1 className="text-2xl font-extrabold leading-snug text-[var(--navy-900)] sm:text-3xl">{questionText}</h1>

          <div className="flex items-start gap-3 rounded-xl bg-[var(--navy-50)] p-4">
            <HelpCircle className="mt-0.5 h-6 w-6 shrink-0 text-[var(--navy-700)]" aria-hidden="true" />
            <p className="text-lg">{hintText}</p>
          </div>

          {field.why && (
            <div className="rounded-xl border border-[var(--line)] p-4">
              <p className="text-sm font-extrabold text-[var(--navy-800)]">{t.whyTitle}</p>
              <p className="text-[var(--ink-soft)]">{tx(field.why, lang)}</p>
            </div>
          )}

          {/* Listening tools */}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void playSpeech(speechText(), slowMode)} className="btn btn-primary btn-sm">
              <Volume2 className="h-5 w-5" aria-hidden="true" />
              {t.listenBtn}
            </button>
            <button type="button" onClick={() => void playSpeech(speechText(), slowMode)} className="btn btn-ghost btn-sm">
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              {t.repeatBtn}
            </button>
            <button
              type="button"
              onClick={handleSlower}
              aria-pressed={slowMode}
              className={`btn btn-sm ${slowMode ? "btn-primary" : "btn-ghost"}`}
            >
              <Gauge className="h-4 w-4" aria-hidden="true" />
              {t.slowerBtn}
            </button>
            {isSpeaking && (
              <button
                type="button"
                onClick={() => {
                  stopAllSpeech();
                  setIsSpeaking(false);
                }}
                className="btn btn-danger btn-sm"
              >
                <Square className="h-4 w-4" aria-hidden="true" />
                {t.stopBtn}
              </button>
            )}
            {!field.sensitive && (
              <button type="button" onClick={handleWhatMeans} className="btn btn-accent btn-sm">
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                {t.whatMeansBtn}
              </button>
            )}
          </div>

          {isSpeaking && (
            <p className="text-sm font-bold text-[var(--navy-700)]" role="status">
              {t.speakingNow} <span className="chip bg-[var(--navy-100)]">{sourceLabel}</span>
            </p>
          )}
          {meta.voiceBorrowed && (
            <p className="text-sm text-[var(--ink-soft)]">
              {fmt(t.voiceBorrowed, {
                lang: meta.english,
                voice: getLanguageMeta(meta.voiceBorrowed).english,
              })}
            </p>
          )}
          {noVoice && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-950">
              {fmt(t.noVoiceHint, { lang: meta.english })}
            </p>
          )}

          {(meaning || meaningLoading) && (
            <div className="rounded-xl border-2 border-[var(--amber-500)] bg-amber-50 p-4" role="status">
              <p className="font-extrabold text-amber-950">{t.whatMeansTitle}</p>
              {meaningLoading ? (
                <p className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t.whatMeansLoading}
                </p>
              ) : (
                <p className="text-lg">{meaning}</p>
              )}
            </div>
          )}

          {notice && (
            <p className="rounded-lg bg-amber-50 p-3 font-semibold text-amber-950" role="status">
              {notice}
            </p>
          )}

          {/* Saved memory shortcut */}
          {savedForField && !hasExisting && !askMemory && (
            <button
              type="button"
              onClick={() => applyValue(savedForField, true)}
              className="btn btn-ghost justify-start"
            >
              <BookmarkCheck className="h-5 w-5 text-[var(--green-700)]" aria-hidden="true" />
              {fmt(t.memUse, { value: savedForField })}
            </button>
          )}

          {/* Private-field gate */}
          {field.sensitive && (
            <div className="rounded-xl border-2 border-[var(--navy-700)] bg-[var(--navy-50)] p-4">
              <p className="flex items-center gap-2 font-extrabold text-[var(--navy-900)]">
                <LockKeyhole className="h-5 w-5" aria-hidden="true" />
                {t.localTitle}
              </p>
              <p>{t.localBody}</p>
              {sensitiveChoice === "ask" && (
                <div className="mt-3 flex flex-col gap-2">
                  <p className="flex items-start gap-2 font-bold">
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--amber-600)]" aria-hidden="true" />
                    {t.sensTitle}
                  </p>
                  <p>{t.sensBody}</p>
                  <button type="button" onClick={() => setSensitiveChoice("voice")} className="btn btn-primary">
                    <Mic className="h-5 w-5" aria-hidden="true" />
                    {t.sensYes}
                  </button>
                  <button type="button" onClick={() => setSensitiveChoice("manual")} className="btn btn-ghost">
                    <Keyboard className="h-5 w-5" aria-hidden="true" />
                    {t.sensNo}
                  </button>
                </div>
              )}
              {sensitiveChoice === "voice" && <p className="mt-2 text-sm font-bold">{t.sensActive}</p>}
              {sensitiveChoice !== "ask" && (
                <button type="button" onClick={() => setSensitiveChoice("ask")} className="mt-2 text-sm font-bold underline">
                  {t.changeChoice}
                </button>
              )}
            </div>
          )}

          {/* Microphone */}
          {!sensitiveGate && (
            <div className="flex flex-col gap-2">
              {(micSupported !== false || (hasSarvam && !field.sensitive)) && (
                <button
                  type="button"
                  onClick={handleMic}
                  className={`btn min-h-[68px] text-xl ${isListening ? "btn-danger" : "btn-primary"}`}
                  aria-pressed={isListening}
                >
                  {isListening ? <Square className="h-6 w-6" aria-hidden="true" /> : <Mic className="h-6 w-6" aria-hidden="true" />}
                  {listenPhase === "recording" ? t.recordingNow : listenPhase === "sending" ? t.sendingAudio : isListening ? t.listeningNow : t.tapMic}
                </button>
              )}
              {micSupported === false && !(hasSarvam && !field.sensitive) && <p className="font-semibold text-[var(--amber-600)]">{t.useChromeOrType}</p>}
              {usedServerVoice && <p className="text-sm text-[var(--ink-soft)]">{t.sarvamSttNotice}</p>}
              {micError && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 font-semibold text-red-800">
                  {micErrorMessage(micError)}
                </p>
              )}
              {heardText && (
                <p className="text-lg">
                  <span className="font-bold">{t.heardLabel}</span> {heardText}
                </p>
              )}
            </div>
          )}

          {/* Demo samples */}
          {!sensitiveGate && field.demoSamples && field.demoSamples.length > 0 && (
            <div className="rounded-xl border border-dashed border-[var(--navy-600)] p-3">
              <p className="mb-2 text-sm font-bold text-[var(--ink-soft)]">{t.demoHint}</p>
              <div className="flex flex-wrap gap-2">
                {field.demoSamples.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => void processTranscript(s.transcript, s.value)}
                    className="btn btn-ghost btn-sm"
                  >
                    {field.sensitive ? maskSensitiveValue(s.value, field.type) : field.type === "select" ? tx(field.options?.find((o) => o.value === s.value)?.label, lang) : s.value}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Typing / selecting */}
          {!(field.sensitive && sensitiveChoice === "ask") && (
            <div className="flex flex-col gap-2">
              <label htmlFor="answer-input" className="font-bold text-[var(--navy-800)]">
                {t.typeLabel}
              </label>
              {field.type === "select" && field.options ? (
                <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={field.label.en}>
                  {field.options.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      role="radio"
                      aria-checked={currentValue === o.value}
                      onClick={() => applyValue(o.value)}
                      className={`btn justify-start ${currentValue === o.value ? "btn-primary" : "btn-ghost"}`}
                    >
                      {currentValue === o.value && <Check className="h-5 w-5" aria-hidden="true" />}
                      {tx(o.label, lang)}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    id="answer-input"
                    type={field.sensitive && !showSensitive ? "password" : "text"}
                    inputMode={["tel", "number", "aadhaar", "bank_account", "otp"].includes(field.type) ? "numeric" : "text"}
                    value={currentValue}
                    onChange={(e) => {
                      onMarkSkipped(field.id, false);
                      onChangeAnswer(field.id, e.target.value);
                      setFromMemory(false);
                      setShowError(false);
                      setPendingConfirm(false);
                    }}
                    placeholder={t.typePh}
                    autoComplete="off"
                    className="field-input"
                  />
                  {field.sensitive && (
                    <button
                      type="button"
                      onClick={() => setShowSensitive((p) => !p)}
                      className="btn btn-ghost shrink-0"
                      aria-label={showSensitive ? t.hideV : t.showV}
                    >
                      {showSensitive ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {showError && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-lg font-bold text-red-800">
              {tx(field.error, lang)}
            </p>
          )}

          {/* Memory permission */}
          {askMemory && (
            <div className="rounded-xl border-2 border-[var(--navy-700)] bg-[var(--navy-50)] p-4" role="dialog" aria-label={t.memAskTitle}>
              <p className="flex items-center gap-2 text-lg font-extrabold text-[var(--navy-900)]">
                <BookmarkCheck className="h-5 w-5" aria-hidden="true" />
                {t.memAskTitle}
              </p>
              <p className="my-2">{t.memAskBody}</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={() => handleMemoryChoice("granted")} className="btn btn-primary">
                  {t.memYes}
                </button>
                <button type="button" onClick={() => handleMemoryChoice("declined")} className="btn btn-ghost">
                  {t.memNo}
                </button>
              </div>
            </div>
          )}

          {/* Confirm */}
          {pendingConfirm && !askMemory && !showError && (
            <div className="rounded-xl border-2 border-[var(--green-700)] bg-green-50 p-4" role="status">
              <p className="font-extrabold text-green-900">{t.confirmTitle}</p>
              <p className="my-1 text-2xl font-extrabold text-[var(--ink)]">{displayValue()}</p>
              {fromMemory && <span className="chip bg-green-100 text-green-900">{t.savedBadge}</span>}
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={handleContinue} className="btn btn-primary">
                  <Check className="h-5 w-5" aria-hidden="true" />
                  {t.confirmYes}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingConfirm(false);
                    setStage("ask");
                    onChangeAnswer(field.id, "");
                    setHeardText("");
                  }}
                  className="btn btn-ghost"
                >
                  {t.confirmChange}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onPrevStep} className="btn btn-ghost">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          {t.backBtn}
        </button>
        <div className="flex flex-wrap gap-2">
          {field.sensitive && (
            <button type="button" onClick={handleLeaveForLater} className="btn btn-ghost">
              <SkipForward className="h-5 w-5" aria-hidden="true" />
              {t.laterBtn}
            </button>
          )}
          {!pendingConfirm && !askMemory && (
            <button type="button" onClick={handleContinue} className="btn btn-primary">
              {isLastStep ? t.reviewBtn : t.nextBtn}
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {demoMode && <span className="sr-only">demo</span>}
    </section>
  );
}
