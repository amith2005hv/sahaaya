"use client";

import { useEffect, useMemo, useState } from "react";
import { ChooseFormScreen } from "@/components/ChooseFormScreen";
import { GuidedFillScreen } from "@/components/GuidedFillScreen";
import { HeaderBar } from "@/components/HeaderBar";
import { HomeScreen } from "@/components/HomeScreen";
import { VillageBand } from "@/components/Illustrations";
import { PhotoProvider } from "@/components/Photo";
import type { PhotoMap } from "@/lib/photos";
import { PrintScreen } from "@/components/PrintScreen";
import { PrivacyScreen } from "@/components/PrivacyScreen";
import { ReviewScreen } from "@/components/ReviewScreen";
import { ScanScreen as ScanLoader } from "@/components/ScanScreen";
import { SAMPLE_FORMS } from "@/data/forms";
import { getUiText } from "@/lib/i18n";
import { getLanguageMeta } from "@/lib/lang";
import {
  clearMemory,
  EMPTY_MEMORY,
  loadMemory,
  saveMemory,
  withConsent,
  withValue,
  withoutValue,
  type MemoryConsent,
  type MemoryState,
} from "@/lib/memory";
import { validateFieldValue } from "@/lib/privacy";
import { stopAllSpeech } from "@/lib/voice";
import type { AiEventRecord, Language, MemoryKey, SampleForm, ScreenName } from "@/types/form";

const TEXT_SIZES = [16, 18, 20];

export function SahaayaApp({ photos = {} }: { photos?: PhotoMap }) {
  const [lang, setLang] = useState<Language>("kn");
  const [textScale, setTextScale] = useState(0);
  const [screen, setScreen] = useState<ScreenName>("home");
  const [previousScreen, setPreviousScreen] = useState<ScreenName>("home");

  const [selectedForm, setSelectedForm] = useState<SampleForm | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [skipped, setSkipped] = useState<Record<string, boolean>>({});
  const [aiEvents, setAiEvents] = useState<AiEventRecord[]>([]);
  /** The answers the person approved, as text. Any later change makes this stale. */
  const [approvedSnapshot, setApprovedSnapshot] = useState<string | null>(null);

  const [memory, setMemory] = useState<MemoryState>(EMPTY_MEMORY);
  const [memoryLoaded, setMemoryLoaded] = useState(false);
  const [demoMode, setDemoMode] = useState(true);
  const [hasSarvam, setHasSarvam] = useState(false);

  const t = getUiText(lang);
  const approved = approvedSnapshot !== null && approvedSnapshot === JSON.stringify(answers);

  useEffect(() => {
    setMemory(loadMemory());
    setMemoryLoaded(true);
  }, []);

  // Keep browser storage in step with memory; "unknown" means nothing is stored at all.
  useEffect(() => {
    if (!memoryLoaded) return;
    if (memory.consent === "unknown") clearMemory();
    else saveMemory(memory);
  }, [memory, memoryLoaded]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `Sahaaya ಸಹಾಯ — ${t.practiceStamp}`;
  }, [lang, t.practiceStamp]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${TEXT_SIZES[textScale]}px`;
  }, [textScale]);

  useEffect(() => {
    let active = true;
    fetch("/api/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { demoMode?: boolean; hasSarvam?: boolean } | null) => {
        if (!active || !data) return;
        setDemoMode(Boolean(data.demoMode));
        setHasSarvam(Boolean(data.hasSarvam));
      })
      .catch(() => {
        // stay in demo mode
      });
    return () => {
      active = false;
    };
  }, []);

  const allValid = useMemo(
    () =>
      selectedForm
        ? selectedForm.fields.every((f) => validateFieldValue(f, answers[f.id] ?? "").valid)
        : false,
    [selectedForm, answers]
  );

  function navigateTo(next: ScreenName, formReady = false) {
    stopAllSpeech();
    // The printable form only opens after approval of exactly these answers.
    if (next === "print" && !(approved && allValid)) {
      setScreen("review");
      window.scrollTo(0, 0);
      return;
    }
    if (next === "privacy" && screen !== "privacy") setPreviousScreen(screen);
    if ((next === "fill" || next === "review" || next === "print") && !selectedForm && !formReady) {
      setScreen("choose");
      return;
    }
    setScreen(next);
    window.scrollTo(0, 0);
  }

  function startForm(form: SampleForm) {
    setSelectedForm(form);
    setStepIndex(0);
    setAnswers({});
    setSkipped({});
    setApprovedSnapshot(null);
    navigateTo("fill", true);
  }

  function wipeScreen() {
    stopAllSpeech();
    setAnswers({});
    setSkipped({});
    setAiEvents([]);
    setStepIndex(0);
    setSelectedForm(null);
    setApprovedSnapshot(null);
  }

  // Memory changes use functional updates so two changes in one tap (consent, then save) both apply.
  function handleConsent(consent: MemoryConsent) {
    setMemory((prev) => withConsent(prev, consent));
  }
  function handleMemorySave(key: MemoryKey, value: string) {
    setMemory((prev) => withValue(prev, key, value));
  }
  function handleMemoryDelete(key: MemoryKey) {
    setMemory((prev) => withoutValue(prev, key));
  }
  function handleMemoryDeleteAll() {
    // Removes every saved value but keeps the person's yes/no choice.
    setMemory((prev) => ({ consent: prev.consent, values: {} }));
  }

  return (
    <PhotoProvider photos={photos}>
    <div className="flex min-h-screen flex-col">
      <HeaderBar
        lang={lang}
        demoMode={demoMode}
        hasSarvam={hasSarvam}
        screen={screen}
        textScale={textScale}
        onChangeLanguage={setLang}
        onChangeTextScale={setTextScale}
        onNavigate={(s) => {
          if (s === "choose") navigateTo("choose");
          else navigateTo(s);
        }}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-16">
        {screen === "home" && (
          <HomeScreen lang={lang} onStart={() => navigateTo("choose")} onScan={() => navigateTo("scan")} />
        )}

        {screen === "choose" && (
          <ChooseFormScreen
            lang={lang}
            forms={SAMPLE_FORMS}
            onSelectForm={startForm}
            onScan={() => navigateTo("scan")}
            onBack={() => navigateTo("home")}
          />
        )}

        {screen === "scan" && (
          <ScanLoader
            lang={lang}
            onUseForm={startForm}
            onRecordScan={(mode) =>
              setAiEvents((prev) => [
                ...prev,
                {
                  id: `scan-${Date.now()}`,
                  fieldId: "scan",
                  fieldLabel: "Photo of a blank form",
                  action: "scan",
                  mode,
                  summary: mode === "live" ? "Blank-form photo sent to Gemini" : "Built-in demo example (photo not read)",
                  timestamp: new Date().toLocaleTimeString(),
                },
              ])
            }
            onBack={() => navigateTo("choose")}
          />
        )}

        {screen === "fill" && selectedForm && (
          <GuidedFillScreen
            key={`${selectedForm.id}-${stepIndex}`}
            lang={lang}
            form={selectedForm}
            stepIndex={stepIndex}
            answers={answers}
            skippedFields={skipped}
            demoMode={demoMode}
            hasSarvam={hasSarvam}
            memory={memory}
            onChangeAnswer={(id, v) => setAnswers((p) => ({ ...p, [id]: v }))}
            onMarkSkipped={(id, s) => setSkipped((p) => ({ ...p, [id]: s }))}
            onRecordAiEvent={(ev) => setAiEvents((p) => [...p, ev])}
            onMemoryConsent={handleConsent}
            onMemorySave={handleMemorySave}
            onPrevStep={() => (stepIndex === 0 ? navigateTo("choose") : setStepIndex((i) => i - 1))}
            onNextStep={() =>
              stepIndex >= selectedForm.fields.length - 1 ? navigateTo("review") : setStepIndex((i) => i + 1)
            }
          />
        )}

        {screen === "review" && selectedForm && (
          <ReviewScreen
            lang={lang}
            form={selectedForm}
            answers={answers}
            skippedFields={skipped}
            approved={approved}
            hasSarvam={hasSarvam}
            onChangeAnswer={(id, v) => setAnswers((p) => ({ ...p, [id]: v }))}
            onRecordAiEvent={(ev) => setAiEvents((p) => [...p, ev])}
            onApprove={() => allValid && setApprovedSnapshot(JSON.stringify(answers))}
            onUnapprove={() => setApprovedSnapshot(null)}
            onOpenPrint={() => navigateTo("print")}
            onBack={() => {
              setStepIndex(selectedForm.fields.length - 1);
              navigateTo("fill");
            }}
          />
        )}

        {screen === "print" && selectedForm && approved && (
          <PrintScreen lang={lang} form={selectedForm} answers={answers} onBack={() => navigateTo("review")} />
        )}

        {screen === "privacy" && (
          <PrivacyScreen
            lang={lang}
            activeForm={selectedForm}
            answers={answers}
            aiEvents={aiEvents}
            memory={memory}
            onDeleteMemoryKey={handleMemoryDelete}
            onDeleteAllMemory={handleMemoryDeleteAll}
            onSetConsent={handleConsent}
            onWipeAll={wipeScreen}
            onBack={() => navigateTo(previousScreen === "privacy" ? "home" : previousScreen)}
          />
        )}
      </main>

      <footer className="no-print mt-auto">
        <VillageBand className="h-12 w-full" />
        <div className="bg-[var(--navy-900)] px-4 py-5 text-center text-sm text-white">
          <p className="mx-auto max-w-3xl font-semibold">{t.footerNote}</p>
          {getLanguageMeta(lang).draft && <p className="mx-auto mt-1 max-w-3xl opacity-80">{t.draftNotice}</p>}
          <button type="button" onClick={() => { wipeScreen(); setScreen("home"); }} className="mt-2 text-xs font-bold underline opacity-90">
            {t.startOver}
          </button>
        </div>
      </footer>
    </div>
    </PhotoProvider>
  );
}

