"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Gauge,
  HelpCircle,
  Keyboard,
  LockKeyhole,
  MessageCircleQuestion,
  Mic,
  MicOff,
  RotateCw,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import {
  explainFieldWithSimpleRules,
  extractFieldWithSimpleRules,
  parseDigitsOnDevice,
} from "@/lib/localExtract";
import {
  containsSensitivePII,
  maskSensitiveValue,
  validateFieldValue,
} from "@/lib/privacy";
import {
  isBrowserSpeechRecognitionSupported,
  speakQuestion,
  startBrowserSpeechRecognition,
  stopAllSpeech,
  type SpeakSource,
  type SpeechErrorReason,
  type VoiceLangCode,
} from "@/lib/voice";
import type {
  AiEventRecord,
  FormField,
  Language,
  SampleForm,
} from "@/types/form";

type GuidedStage =
  | "explain"
  | "ask"
  | "listen"
  | "extract"
  | "validate"
  | "confirm";

type SensitiveChoice = "ask" | "voice" | "manual";

interface GuidedFillScreenProps {
  lang: Language;
  form: SampleForm;
  stepIndex: number;
  answers: Record<string, string>;
  skippedFields: Record<string, boolean>;
  demoMode: boolean;
  hasSarvam: boolean;
  onChangeAnswer: (fieldId: string, value: string) => void;
  onMarkSkipped: (fieldId: string, skipped: boolean) => void;
  onRecordAiEvent: (event: AiEventRecord) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

export function GuidedFillScreen({
  lang,
  form,
  stepIndex,
  answers,
  skippedFields,
  demoMode,
  hasSarvam,
  onChangeAnswer,
  onMarkSkipped,
  onRecordAiEvent,
  onPrevStep,
  onNextStep,
}: GuidedFillScreenProps) {
  const t = UI_TEXT[lang];
  const field: FormField = form.fields[stepIndex];
  const currentValue = answers[field.id] ?? "";
  const isSkipped = Boolean(skippedFields[field.id]);

  const [stage, setStage] = useState<GuidedStage>("ask");
  const [sensitiveChoice, setSensitiveChoice] =
    useState<SensitiveChoice>("ask");

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakSource, setSpeakSource] = useState<SpeakSource>("none");
  const [slowMode, setSlowMode] = useState(false);
  const [noKannadaVoice, setNoKannadaVoice] = useState(false);

  const [meaningOpen, setMeaningOpen] = useState(false);
  const [meaningLoading, setMeaningLoading] = useState(false);
  const [meaningText, setMeaningText] = useState<{
    kn: string;
    en: string;
  } | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLangCode>(
    lang === "kn" ? "kn-IN" : "en-IN"
  );
  const [micError, setMicError] = useState<SpeechErrorReason | null>(null);
  const [heardText, setHeardText] = useState("");
  const [extractNote, setExtractNote] = useState<{
    kn: string;
    en: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<{ kn: string; en: string } | null>(
    null
  );
  const [pendingConfirm, setPendingConfirm] = useState(false);

  const [showSensitive, setShowSensitive] = useState(false);
  const [micSupported, setMicSupported] = useState<boolean | null>(null);
  const stopListeningRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setMicSupported(isBrowserSpeechRecognitionSupported());
  }, []);

  useEffect(() => {
    setVoiceLang(lang === "kn" ? "kn-IN" : "en-IN");
  }, [lang]);

  useEffect(() => {
    setErrorMsg(null);
    setMicError(null);
    setHeardText("");
    setExtractNote(null);
    setMeaningOpen(false);
    setMeaningText(null);
    setShowSensitive(false);
    setNoKannadaVoice(false);
    setIsListening(false);
    stopListeningRef.current?.();
    stopListeningRef.current = null;
    stopAllSpeech();
    setIsSpeaking(false);
    setSpeakSource("none");

    const hasExisting = Boolean((answers[field.id] ?? "").trim());
    setPendingConfirm(hasExisting);
    setStage(hasExisting ? "confirm" : "ask");

    if (field.sensitive) {
      setSensitiveChoice(hasExisting || skippedFields[field.id] ? "manual" : "ask");
    } else {
      setSensitiveChoice("ask");
    }
    // Reset per-field state only when switching field
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [field.id]);

  const progressPercent = Math.round(
    ((stepIndex + 1) / form.fields.length) * 100
  );

  function getQuestionSpeechText(): string {
    return lang === "kn"
      ? `${field.plainKannadaExplanation}. ${field.kannadaQuestion}`
      : `${field.englishQuestion}. ${field.kannadaQuestion}`;
  }

  async function playSpeech(textToSpeak: string, useSlow: boolean) {
    if (isListening) {
      stopListeningRef.current?.();
      stopListeningRef.current = null;
      setIsListening(false);
    }

    setNoKannadaVoice(false);
    await speakQuestion({
      text: textToSpeak,
      lang,
      rate: useSlow ? 0.72 : 0.95,
      hasSarvam,
      sensitive: field.sensitive,
      onStart: (source) => {
        setSpeakSource(source);
        setIsSpeaking(true);
      },
      onEnd: () => {
        setIsSpeaking(false);
      },
      onNoKannadaVoice: () => {
        if (!hasSarvam) {
          setNoKannadaVoice(true);
        }
      },
    });
  }

  function handleStopSpeaking() {
    stopAllSpeech();
    setIsSpeaking(false);
  }

  function handleSlowerToggle() {
    const nextSlow = !slowMode;
    setSlowMode(nextSlow);
    void playSpeech(getQuestionSpeechText(), nextSlow);
  }

  async function handleWhatDoesThisMean() {
    setStage("explain");
    setMeaningOpen(true);
    setMeaningLoading(true);

    try {
      const res = await fetch("/api/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "explain",
          fieldId: field.id,
          englishLabel: field.englishLabel,
          kannadaQuestion: field.kannadaQuestion,
          plainKannadaExplanation: field.plainKannadaExplanation,
          validationMessageKn: field.validation.messageKn,
          validationMessageEn: field.validation.messageEn,
          sampleValue: field.demoSamples?.[0]?.value,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          demoMode?: boolean;
          explanationKn?: string;
          explanationEn?: string;
        };
        if (data.explanationKn && data.explanationEn) {
          setMeaningText({
            kn: data.explanationKn,
            en: data.explanationEn,
          });
          onRecordAiEvent({
            id: `${field.id}-explain-${Date.now()}`,
            fieldId: field.id,
            fieldLabel: field.englishLabel,
            action: "explain",
            mode: data.demoMode ? "demo" : "live",
            summary: "Asked: What does this mean?",
            timestamp: new Date().toLocaleTimeString(),
          });
          setMeaningLoading(false);
          return;
        }
      }
    } catch {
      // Fallback to simple local rules
    }

    const local = explainFieldWithSimpleRules({
      englishLabel: field.englishLabel,
      plainKannadaExplanation: field.plainKannadaExplanation,
      validationMessageKn: field.validation.messageKn,
      validationMessageEn: field.validation.messageEn,
      sampleValue: field.demoSamples?.[0]?.value,
    });
    setMeaningText({ kn: local.explanationKn, en: local.explanationEn });
    setMeaningLoading(false);
  }

  function applyExtractedAndValidate(
    extracted: string,
    note?: { kn: string; en: string }
  ) {
    onMarkSkipped(field.id, false);
    onChangeAnswer(field.id, extracted);
    if (note) setExtractNote(note);

    setStage("validate");
    const check = validateFieldValue(field, extracted);
    if (!check.valid) {
      setErrorMsg({
        kn: check.errorKn ?? field.validation.messageKn,
        en: check.errorEn ?? field.validation.messageEn,
      });
      setPendingConfirm(false);
      return;
    }

    setErrorMsg(null);
    setPendingConfirm(true);
    setStage("confirm");
  }

  async function processSpokenTranscript(
    transcript: string,
    fallbackValue?: string
  ) {
    setErrorMsg(null);
    setMicError(null);

    // Sensitive fields: ALWAYS parse digits on-device ONLY, mask on screen, never call AI
    if (field.sensitive) {
      setStage("extract");
      const parsedDigits = parseDigitsOnDevice(transcript);
      setHeardText(
        parsedDigits
          ? maskSensitiveValue(parsedDigits, field.type)
          : "••••"
      );
      applyExtractedAndValidate(parsedDigits, {
        kn: "ಫೋನ್ ಒಳಗೆ ಅಂಕಿಗಳನ್ನು ಮಾತ್ರ ತೆಗೆದುಕೊಂಡು ಮರೆಮಾಡಲಾಗಿದೆ.",
        en: "Parsed digits on device only and masked them.",
      });
      return;
    }

    setHeardText(transcript);
    setStage("extract");

    // Hard PII check even on non-sensitive fields
    if (containsSensitivePII(transcript)) {
      const localDigits = parseDigitsOnDevice(transcript);
      applyExtractedAndValidate(fallbackValue || localDigits, {
        kn: "ಸುರಕ್ಷತೆಗಾಗಿ ಫೋನ್ ಒಳಗೆ ಮಾತ್ರ ಸಂಸ್ಕರಿಸಲಾಗಿದೆ.",
        en: "Processed locally for privacy safety.",
      });
      return;
    }

    try {
      const res = await fetch("/api/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "extract",
          fieldId: field.id,
          englishLabel: field.englishLabel,
          fieldType: field.type,
          sensitive: false,
          transcript,
          options: field.options,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          demoMode?: boolean;
          extractedValue?: string;
          noteKn?: string;
          noteEn?: string;
        };
        const value =
          fallbackValue && data.demoMode
            ? fallbackValue
            : data.extractedValue || fallbackValue || transcript;
        onRecordAiEvent({
          id: `${field.id}-extract-${Date.now()}`,
          fieldId: field.id,
          fieldLabel: field.englishLabel,
          action: "extract",
          mode: data.demoMode ? "demo" : "live",
          summary: transcript,
          timestamp: new Date().toLocaleTimeString(),
        });
        applyExtractedAndValidate(value, {
          kn: data.noteKn ?? "ಧ್ವನಿಯಿಂದ ಉತ್ತರವನ್ನು ತೆಗೆದುಕೊಳ್ಳಲಾಗಿದೆ.",
          en: data.noteEn ?? "Extracted value from speech.",
        });
        return;
      }
    } catch {
      // Fall back locally to simple rules
    }

    const local = extractFieldWithSimpleRules(transcript, {
      fieldId: field.id,
      fieldType: field.type,
      englishLabel: field.englishLabel,
      options: field.options,
    });
    applyExtractedAndValidate(fallbackValue || local.value, {
      kn: local.noteKn,
      en: local.noteEn,
    });
  }

  function handleMicToggle() {
    if (micSupported === false) return;
    if (field.sensitive && sensitiveChoice !== "voice") return;

    if (isListening) {
      stopListeningRef.current?.();
      stopListeningRef.current = null;
      setIsListening(false);
      return;
    }

    stopAllSpeech();
    setIsSpeaking(false);
    setErrorMsg(null);
    setMicError(null);
    setPendingConfirm(false);
    setStage("listen");
    setIsListening(true);

    stopListeningRef.current = startBrowserSpeechRecognition({
      voiceLang,
      onTranscript: (transcript) => {
        void processSpokenTranscript(transcript);
      },
      onError: (reason) => {
        setMicError(reason);
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  }

  function getMicErrorMessage(reason: SpeechErrorReason): string {
    switch (reason) {
      case "denied":
        return t.micDeniedMsg;
      case "silence":
        return t.micSilenceMsg;
      case "audio-capture":
        return t.micCaptureMsg;
      case "network":
        return t.micNetworkMsg;
      case "unsupported":
        return t.micUnavailable;
      default:
        return t.micUnknownMsg;
    }
  }

  function handleNextOrReview() {
    // Sensitive field intentionally left for later can proceed cleanly
    if (field.sensitive && isSkipped && !currentValue.trim()) {
      onNextStep();
      return;
    }

    setStage("validate");
    const result = validateFieldValue(field, currentValue);
    if (!result.valid) {
      setErrorMsg({
        kn: result.errorKn ?? field.validation.messageKn,
        en: result.errorEn ?? field.validation.messageEn,
      });
      setPendingConfirm(false);
      return;
    }

    setErrorMsg(null);
    onMarkSkipped(field.id, false);
    onNextStep();
  }

  function handleLeaveForLater() {
    onChangeAnswer(field.id, "");
    onMarkSkipped(field.id, true);
    setErrorMsg(null);
    setPendingConfirm(false);
    onNextStep();
  }

  function formatConfirmDisplay(): string {
    if (!currentValue) return "—";
    if (field.sensitive) {
      return showSensitive
        ? currentValue
        : maskSensitiveValue(currentValue, field.type);
    }
    if (field.type === "select" && field.options) {
      const opt = field.options.find((o) => o.value === currentValue);
      if (opt) {
        return lang === "kn"
          ? `${opt.labelKn} (${opt.labelEn})`
          : `${opt.labelEn} (${opt.labelKn})`;
      }
    }
    return currentValue;
  }

  const isLastStep = stepIndex === form.fields.length - 1;
  const speakSourceLabel =
    speakSource === "sarvam-cache"
      ? t.speakingSarvamCacheBadge
      : speakSource === "sarvam-live"
        ? t.speakingSarvamLiveBadge
        : t.speakingBrowserBadge;

  const flowSteps: { key: GuidedStage; label: string }[] = [
    { key: "explain", label: t.flowExplain },
    { key: "ask", label: t.flowAsk },
    { key: "listen", label: t.flowListen },
    { key: "extract", label: t.flowExtract },
    { key: "validate", label: t.flowValidate },
    { key: "confirm", label: t.flowConfirm },
  ];

  return (
    <section className="flex flex-col gap-5">
      {/* Progress & 6-Step Guided Flow Strip */}
      <div className="rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between text-base font-extrabold text-slate-900">
          <span>{lang === "kn" ? form.titleKn : form.titleEn}</span>
          <span className="rounded-full bg-slate-900 px-3 py-1 text-sm text-white">
            {t.stepPrefix} {stepIndex + 1} {t.ofText} {form.fields.length}
          </span>
        </div>
        <div
          className="mt-3 h-4 w-full overflow-hidden rounded-full border border-slate-400 bg-slate-200"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-emerald-700 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Guided steps">
          {flowSteps.map((s) => {
            const active = stage === s.key;
            return (
              <span
                key={s.key}
                className={`rounded-lg px-2 py-1 text-xs font-extrabold ${
                  active
                    ? "bg-emerald-800 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {s.label}
              </span>
            );
          })}
        </div>
      </div>

      {/* Main Question Card */}
      <div className="rounded-3xl border-2 border-slate-900 bg-white p-5 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-lg bg-slate-100 px-3 py-1 text-sm font-extrabold text-slate-800">
            {field.englishLabel}
          </span>
          <div className="flex items-center gap-2">
            {isSkipped && !currentValue && (
              <span className="rounded-lg bg-slate-200 px-2.5 py-1 text-xs font-extrabold text-slate-800">
                {t.leftForLaterBadge}
              </span>
            )}
            {field.required && (
              <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-950">
                {lang === "kn" ? "ಅಗತ್ಯವಿದೆ" : "Required"}
              </span>
            )}
          </div>
        </div>

        {/* Step 1: Plain Kannada Explanation FIRST */}
        <div className="mt-4 flex items-start gap-3 rounded-2xl border-2 border-blue-900/30 bg-blue-50 p-4">
          <HelpCircle
            className="mt-0.5 h-6 w-6 shrink-0 text-blue-900"
            aria-hidden="true"
          />
          <p className="text-lg font-semibold leading-relaxed text-slate-900">
            {field.plainKannadaExplanation}
          </p>
        </div>

        {/* Step 2: Ask One Question */}
        <h1 className="mt-4 text-2xl font-extrabold leading-snug text-slate-950 sm:text-3xl">
          {lang === "kn" ? field.kannadaQuestion : field.englishQuestion}
        </h1>
        <p className="mt-1 text-base font-bold text-slate-600">
          {lang === "kn" ? field.englishQuestion : field.kannadaQuestion}
        </p>

        {/* Speaking Controls + "What does this mean?" */}
        <div className="mt-4 rounded-2xl border-2 border-blue-900/30 bg-blue-50/50 p-3">
          {isSpeaking && (
            <div
              role="status"
              className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-blue-900 bg-blue-900 px-3 py-2 text-white"
            >
              <span className="flex items-center gap-2 text-base font-extrabold">
                <Volume2 className="h-5 w-5 animate-pulse" aria-hidden="true" />
                <span>{t.speakingNow}</span>
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold">
                  {speakSourceLabel}
                </span>
              </span>
              <button
                type="button"
                onClick={handleStopSpeaking}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-sm font-extrabold text-blue-950"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>{t.stopSpeakingBtn}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => void playSpeech(getQuestionSpeechText(), slowMode)}
            className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-2xl border-2 border-slate-950 bg-blue-800 px-5 py-3 text-xl font-extrabold text-white shadow-sm hover:bg-blue-900 active:scale-[0.98]"
          >
            <Volume2 className="h-7 w-7" aria-hidden="true" />
            <span>{isSpeaking ? t.speakingNow : t.listenBtn}</span>
          </button>

          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void playSpeech(getQuestionSpeechText(), slowMode)}
              className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl border-2 border-slate-900 bg-white px-3 py-2 text-base font-extrabold text-slate-950 hover:bg-slate-100"
            >
              <RotateCw className="h-5 w-5" aria-hidden="true" />
              <span>{t.repeatBtn}</span>
            </button>

            <button
              type="button"
              onClick={handleSlowerToggle}
              aria-pressed={slowMode}
              className={`flex min-h-[50px] items-center justify-center gap-2 rounded-xl border-2 px-3 py-2 text-base font-extrabold ${
                slowMode
                  ? "border-blue-950 bg-blue-200 text-blue-950"
                  : "border-slate-900 bg-white text-slate-950 hover:bg-slate-100"
              }`}
            >
              <Gauge className="h-5 w-5" aria-hidden="true" />
              <span>
                {t.slowerBtn} {slowMode ? "(0.7x)" : ""}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleWhatDoesThisMean()}
            className="mt-2.5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-900 bg-amber-100 px-4 py-2 text-base font-extrabold text-slate-950 hover:bg-amber-200"
          >
            <MessageCircleQuestion className="h-5 w-5" aria-hidden="true" />
            <span>{t.whatMeansBtn}</span>
          </button>

          {meaningOpen && (
            <div className="mt-3 rounded-xl border-2 border-amber-900 bg-white p-3.5">
              <p className="text-xs font-extrabold uppercase text-amber-900">
                {t.whatMeansTitle}
              </p>
              {meaningLoading ? (
                <p className="mt-1 text-base font-bold text-slate-700">
                  {t.whatMeansLoading}
                </p>
              ) : (
                meaningText && (
                  <div className="mt-1 flex flex-col gap-2">
                    <p className="text-lg font-bold leading-snug text-slate-950">
                      {lang === "kn" ? meaningText.kn : meaningText.en}
                    </p>
                    <p className="text-sm font-semibold text-slate-600">
                      {lang === "kn" ? meaningText.en : meaningText.kn}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void playSpeech(
                          lang === "kn" ? meaningText.kn : meaningText.en,
                          slowMode
                        )
                      }
                      className="inline-flex min-h-[42px] w-fit items-center gap-2 rounded-lg border border-slate-900 bg-slate-100 px-3 py-1.5 text-sm font-extrabold text-slate-950"
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                      <span>{t.listenBtn}</span>
                    </button>
                  </div>
                )
              )}
            </div>
          )}

          {noKannadaVoice && (
            <p className="mt-2.5 rounded-xl border border-amber-800 bg-amber-50 p-2.5 text-sm font-bold text-amber-950">
              {t.noKannadaVoiceHint}
            </p>
          )}
        </div>

        {/* SENSITIVE FIELD FLOW: 1) Explain why needed + Yes/No browser voice warning */}
        {field.sensitive ? (
          <div className="mt-5 flex flex-col gap-4">
            <div className="rounded-2xl border-2 border-emerald-900 bg-emerald-50 p-4">
              <div className="flex items-start gap-3">
                <LockKeyhole
                  className="mt-0.5 h-7 w-7 shrink-0 text-emerald-900"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-lg font-extrabold text-emerald-950">
                    {t.localOnlyBannerTitle}
                  </p>
                  <p className="mt-1 text-base font-semibold text-emerald-900">
                    {t.localOnlyBannerBody}
                  </p>
                </div>
              </div>
            </div>

            {sensitiveChoice === "ask" ? (
              <div className="rounded-2xl border-2 border-amber-900 bg-amber-50 p-4">
                <h2 className="text-lg font-extrabold text-slate-950">
                  {t.whyNeededTitle}
                </h2>
                <p className="mt-1 text-lg font-semibold text-slate-900">
                  {lang === "kn"
                    ? (field.whyNeededKn ?? field.plainKannadaExplanation)
                    : (field.whyNeededEn ?? field.englishQuestion)}
                </p>

                <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-900 bg-white p-3">
                  <ShieldAlert
                    className="mt-0.5 h-6 w-6 shrink-0 text-amber-800"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-base font-extrabold text-slate-950">
                      {t.sensitiveVoiceNoticeTitle}
                    </p>
                    <p className="mt-1 text-base font-semibold leading-snug text-slate-800">
                      {t.sensitiveVoiceNoticeBody}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => setSensitiveChoice("voice")}
                    className="flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-950 bg-amber-300 px-4 py-3 text-lg font-extrabold text-slate-950 hover:bg-amber-400"
                  >
                    <Mic className="h-6 w-6 shrink-0" aria-hidden="true" />
                    <span>{t.sensitiveYesBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSensitiveChoice("manual")}
                    className="flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-white px-4 py-3 text-lg font-extrabold text-slate-950 hover:bg-slate-100"
                  >
                    <Keyboard className="h-6 w-6 shrink-0" aria-hidden="true" />
                    <span>{t.sensitiveNoBtn}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <button
                  type="button"
                  onClick={() => setSensitiveChoice("ask")}
                  className="w-fit rounded-xl border border-slate-800 bg-slate-100 px-3 py-1.5 text-sm font-extrabold text-slate-900 hover:bg-slate-200"
                >
                  {t.changeSensitiveChoiceBtn}
                </button>

                {sensitiveChoice === "voice" && (
                  <div className="rounded-2xl border-2 border-slate-900 bg-amber-50/70 p-4">
                    <p className="mb-3 text-sm font-extrabold text-emerald-950">
                      {t.sensitiveVoiceActiveNote}
                    </p>

                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-slate-800">
                        {t.voiceLangLabel}
                      </span>
                      <div className="inline-flex rounded-xl border-2 border-slate-900 bg-white p-1">
                        <button
                          type="button"
                          onClick={() => setVoiceLang("kn-IN")}
                          className={`min-h-[38px] rounded-lg px-3 py-1 text-sm font-extrabold ${
                            voiceLang === "kn-IN"
                              ? "bg-slate-900 text-white"
                              : "text-slate-800 hover:bg-slate-100"
                          }`}
                        >
                          ಕನ್ನಡ (kn-IN)
                        </button>
                        <button
                          type="button"
                          onClick={() => setVoiceLang("en-IN")}
                          className={`min-h-[38px] rounded-lg px-3 py-1 text-sm font-extrabold ${
                            voiceLang === "en-IN"
                              ? "bg-slate-900 text-white"
                              : "text-slate-800 hover:bg-slate-100"
                          }`}
                        >
                          English (en-IN)
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleMicToggle}
                      disabled={micSupported === false}
                      className={`flex min-h-[84px] w-full items-center justify-center gap-3 rounded-2xl border-2 border-slate-950 px-5 py-4 text-2xl font-extrabold shadow-md transition active:scale-[0.98] ${
                        micSupported === false
                          ? "cursor-not-allowed bg-slate-200 text-slate-600"
                          : isListening
                            ? "bg-red-700 text-white ring-4 ring-red-300"
                            : "bg-amber-300 text-slate-950 hover:bg-amber-400"
                      }`}
                    >
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
                          isListening
                            ? "animate-pulse bg-white text-red-700"
                            : "bg-slate-950 text-amber-300"
                        }`}
                      >
                        {micSupported === false ? (
                          <MicOff className="h-7 w-7" aria-hidden="true" />
                        ) : (
                          <Mic className="h-7 w-7" aria-hidden="true" />
                        )}
                      </span>
                      <span className="text-left leading-tight">
                        {isListening ? t.listeningNow : t.speakAnswerBtn}
                      </span>
                    </button>

                    {micSupported === false && (
                      <p className="mt-3 rounded-xl border border-amber-900 bg-amber-100 p-3 text-sm font-bold text-amber-950">
                        {t.micUnavailable}
                      </p>
                    )}

                    {micError && micSupported !== false && (
                      <div
                        role="alert"
                        className="mt-3 flex items-start gap-2 rounded-xl border-2 border-red-900 bg-red-50 p-3 text-base font-bold text-red-950"
                      >
                        <AlertCircle
                          className="mt-0.5 h-5 w-5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{getMicErrorMessage(micError)}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Sensitive Masked Input + Demo Practice Dummy + Leave for Later */}
                {renderAnswerInput()}

                <button
                  type="button"
                  onClick={handleLeaveForLater}
                  className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-slate-100 px-4 py-3 text-lg font-extrabold text-slate-950 hover:bg-slate-200"
                >
                  <SkipForward className="h-5 w-5" aria-hidden="true" />
                  <span>{t.leaveForLaterBtn}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          /* NON-SENSITIVE FIELD FLOW: Big Mic + Demo Voice Samples + Typing Fallback */
          <div className="mt-5 flex flex-col gap-4">
            <div className="rounded-2xl border-2 border-slate-900 bg-amber-50/60 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-slate-800">
                  {t.voiceLangLabel}
                </span>
                <div className="inline-flex rounded-xl border-2 border-slate-900 bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setVoiceLang("kn-IN")}
                    className={`min-h-[38px] rounded-lg px-3 py-1 text-sm font-extrabold ${
                      voiceLang === "kn-IN"
                        ? "bg-slate-900 text-white"
                        : "text-slate-800 hover:bg-slate-100"
                    }`}
                  >
                    ಕನ್ನಡ (kn-IN)
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceLang("en-IN")}
                    className={`min-h-[38px] rounded-lg px-3 py-1 text-sm font-extrabold ${
                      voiceLang === "en-IN"
                        ? "bg-slate-900 text-white"
                        : "text-slate-800 hover:bg-slate-100"
                    }`}
                  >
                    English (en-IN)
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={handleMicToggle}
                disabled={micSupported === false}
                className={`flex min-h-[84px] w-full items-center justify-center gap-3 rounded-2xl border-2 border-slate-950 px-5 py-4 text-2xl font-extrabold shadow-md transition active:scale-[0.98] ${
                  micSupported === false
                    ? "cursor-not-allowed bg-slate-200 text-slate-600"
                    : isListening
                      ? "bg-red-700 text-white ring-4 ring-red-300"
                      : "bg-amber-300 text-slate-950 hover:bg-amber-400"
                }`}
              >
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
                    isListening
                      ? "animate-pulse bg-white text-red-700"
                      : "bg-slate-950 text-amber-300"
                  }`}
                >
                  {micSupported === false ? (
                    <MicOff className="h-7 w-7" aria-hidden="true" />
                  ) : (
                    <Mic className="h-7 w-7" aria-hidden="true" />
                  )}
                </span>
                <span className="text-left leading-tight">
                  {isListening ? t.listeningNow : t.speakAnswerBtn}
                </span>
              </button>

              {micSupported === false && (
                <div
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-amber-900 bg-amber-100 p-3 text-sm font-bold text-amber-950"
                >
                  <AlertCircle
                    className="mt-0.5 h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t.micUnavailable}</span>
                </div>
              )}

              {micError && micSupported !== false && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border-2 border-red-900 bg-red-50 p-3 text-base font-bold text-red-950"
                >
                  <AlertCircle
                    className="mt-0.5 h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{getMicErrorMessage(micError)}</span>
                </div>
              )}
            </div>

            {renderAnswerInput()}
          </div>
        )}

        {/* Heard Transcript Preview */}
        {heardText && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-800 bg-emerald-50 p-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-800"
              aria-hidden="true"
            />
            <div className="text-base font-bold text-emerald-950">
              <span className="block text-xs uppercase text-emerald-800">
                {t.heardLabel}
              </span>
              <span>“{heardText}”</span>
              {extractNote && (
                <span className="mt-0.5 block text-sm font-semibold text-emerald-900">
                  {lang === "kn" ? extractNote.kn : extractNote.en}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Step 6: Confirm Extracted & Validated Value */}
        {pendingConfirm && currentValue.trim() && !errorMsg && (
          <div className="mt-4 rounded-2xl border-2 border-emerald-950 bg-emerald-50 p-4 shadow-sm">
            <p className="text-sm font-extrabold uppercase text-emerald-900">
              {t.confirmCardTitle}
            </p>
            <p className="mt-1 break-words text-2xl font-extrabold text-slate-950">
              {formatConfirmDisplay()}
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleNextOrReview}
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 border-slate-950 bg-emerald-800 px-4 py-2 text-lg font-extrabold text-white hover:bg-emerald-900"
              >
                <Check className="h-5 w-5" aria-hidden="true" />
                <span>{t.confirmYesNextBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingConfirm(false);
                  setStage("listen");
                }}
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 border-slate-900 bg-white px-4 py-2 text-lg font-extrabold text-slate-950 hover:bg-slate-100"
              >
                <span>{t.confirmChangeBtn}</span>
              </button>
            </div>
          </div>
        )}

        {/* Validation Error */}
        {errorMsg && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-2xl border-2 border-red-900 bg-red-50 p-4 text-red-950"
          >
            <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            <p className="text-lg font-extrabold">
              {lang === "kn" ? errorMsg.kn : errorMsg.en}
            </p>
          </div>
        )}
      </div>

      {/* Bottom Navigation Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onPrevStep}
          className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-white px-4 py-3 text-xl font-extrabold text-slate-950 hover:bg-slate-100"
        >
          <ArrowLeft className="h-6 w-6" aria-hidden="true" />
          <span>{t.backBtn}</span>
        </button>

        <button
          type="button"
          onClick={handleNextOrReview}
          className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-950 bg-emerald-800 px-4 py-3 text-xl font-extrabold text-white shadow-sm hover:bg-emerald-900 active:scale-[0.98]"
        >
          <span>{isLastStep ? t.reviewBtn : t.nextBtn}</span>
          <ArrowRight className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
    </section>
  );

  function renderAnswerInput() {
    return (
      <>
        {field.demoSamples && field.demoSamples.length > 0 && (
          <div className="rounded-2xl border border-slate-300 bg-slate-50 p-3">
            <p className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-slate-800">
              <Sparkles className="h-4 w-4 text-blue-800" aria-hidden="true" />
              <span>
                {field.sensitive
                  ? lang === "kn"
                    ? "ಅಭ್ಯಾಸಕ್ಕೆ ಮಾದರಿ ಸಂಖ್ಯೆ ತುಂಬಿ (ಸ್ಥಳೀಯ ಮಾತ್ರ):"
                    : "Tap a dummy practice number (stays local only):"
                  : demoMode
                    ? t.demoVoiceHint
                    : lang === "kn"
                      ? "ತ್ವರಿತ ಮಾದರಿ ಉತ್ತರ:"
                      : "Quick sample answer:"}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              {field.demoSamples.map((sample) => (
                <button
                  key={sample.value}
                  type="button"
                  onClick={() => {
                    if (field.sensitive) {
                      void processSpokenTranscript(sample.value);
                    } else {
                      void processSpokenTranscript(
                        sample.spokenTranscriptKn || sample.value,
                        sample.value
                      );
                    }
                  }}
                  className="min-h-[48px] rounded-xl border-2 border-slate-900 bg-white px-4 py-2 text-base font-extrabold text-slate-950 hover:bg-amber-100"
                >
                  {lang === "kn" ? sample.labelKn : sample.labelEn}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          {field.type !== "select" && (
            <label
              htmlFor={`field-input-${field.id}`}
              className="mb-2 flex items-center gap-2 text-sm font-extrabold text-slate-700"
            >
              <Keyboard className="h-4 w-4" aria-hidden="true" />
              <span>{t.typingFallbackLabel}</span>
            </label>
          )}

          {field.type === "select" && field.options ? (
            <div className="flex flex-col gap-3">
              {field.options.map((option) => {
                const selected = currentValue === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => applyExtractedAndValidate(option.value)}
                    className={`flex min-h-[60px] w-full items-center justify-between rounded-2xl border-2 px-5 py-3 text-left text-xl font-extrabold transition ${
                      selected
                        ? "border-emerald-950 bg-emerald-800 text-white"
                        : "border-slate-900 bg-white text-slate-950 hover:bg-slate-100"
                    }`}
                  >
                    <span>
                      {lang === "kn" ? option.labelKn : option.labelEn}
                    </span>
                    <span className="text-sm font-bold opacity-85">
                      {lang === "kn" ? option.labelEn : option.labelKn}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="relative flex items-center gap-2">
              <input
                id={`field-input-${field.id}`}
                type={
                  field.sensitive && !showSensitive
                    ? "password"
                    : field.type === "number"
                      ? "number"
                      : "text"
                }
                inputMode={
                  field.type === "number" ||
                  field.type === "tel" ||
                  field.type === "aadhaar" ||
                  field.type === "bank_account" ||
                  field.type === "otp"
                    ? "numeric"
                    : "text"
                }
                value={currentValue}
                onChange={(e) => {
                  onMarkSkipped(field.id, false);
                  onChangeAnswer(field.id, e.target.value);
                  setErrorMsg(null);
                  setPendingConfirm(false);
                }}
                placeholder={t.typePlaceholder}
                autoComplete="off"
                className="min-h-[64px] w-full rounded-2xl border-2 border-slate-950 bg-white px-4 py-3 text-2xl font-extrabold text-slate-950 placeholder:text-slate-400"
                aria-label={field.englishLabel}
              />
              {field.sensitive && (
                <button
                  type="button"
                  onClick={() => setShowSensitive((prev) => !prev)}
                  className="flex min-h-[64px] shrink-0 items-center gap-1.5 rounded-2xl border-2 border-slate-900 bg-slate-100 px-4 text-base font-extrabold text-slate-950"
                  aria-label={showSensitive ? t.hideValue : t.showValue}
                >
                  {showSensitive ? (
                    <EyeOff className="h-6 w-6" aria-hidden="true" />
                  ) : (
                    <Eye className="h-6 w-6" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {showSensitive ? t.hideValue : t.showValue}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </>
    );
  }
}
