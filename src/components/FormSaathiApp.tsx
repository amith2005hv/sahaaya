"use client";

import { useEffect, useState } from "react";
import { ChooseFormScreen } from "@/components/ChooseFormScreen";
import { GuidedFillScreen } from "@/components/GuidedFillScreen";
import { HeaderBar } from "@/components/HeaderBar";
import { HomeScreen } from "@/components/HomeScreen";
import { PrivacyScreen } from "@/components/PrivacyScreen";
import { ReviewScreen } from "@/components/ReviewScreen";
import { SAMPLE_FORMS } from "@/lib/forms";
import { stopAllSpeech } from "@/lib/voice";
import type {
  AiEventRecord,
  Language,
  SampleForm,
  ScreenName,
} from "@/types/form";

export function FormSaathiApp() {
  const [lang, setLang] = useState<Language>("kn");
  const [screen, setScreen] = useState<ScreenName>("home");
  const [previousScreen, setPreviousScreen] = useState<ScreenName>("home");

  const [selectedForm, setSelectedForm] = useState<SampleForm | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [skippedFields, setSkippedFields] = useState<Record<string, boolean>>(
    {}
  );
  const [aiEvents, setAiEvents] = useState<AiEventRecord[]>([]);

  const [demoMode, setDemoMode] = useState(true);
  const [hasSarvam, setHasSarvam] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/status")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (data: { demoMode?: boolean; hasSarvam?: boolean } | null) => {
          if (!active || !data) return;
          setDemoMode(Boolean(data.demoMode));
          setHasSarvam(Boolean(data.hasSarvam));
        }
      )
      .catch(() => {
        // Default safely to Demo Mode
      });
    return () => {
      active = false;
    };
  }, []);

  function navigateTo(next: ScreenName) {
    stopAllSpeech();
    if (next === "privacy" && screen !== "privacy") {
      setPreviousScreen(screen);
    }
    setScreen(next);
  }

  function handleSelectForm(form: SampleForm) {
    setSelectedForm(form);
    setStepIndex(0);
    setAnswers({});
    setSkippedFields({});
    setAiEvents([]);
    navigateTo("fill");
  }

  function handleWipeAll() {
    stopAllSpeech();
    setAnswers({});
    setSkippedFields({});
    setAiEvents([]);
    setStepIndex(0);
    setSelectedForm(null);
  }

  function handleClearAndStartOver() {
    handleWipeAll();
    setScreen("home");
  }

  return (
    <div className="min-h-screen bg-[#f8faf8]">
      <HeaderBar
        lang={lang}
        demoMode={demoMode}
        screen={screen}
        onToggleLanguage={() =>
          setLang((prev) => (prev === "kn" ? "en" : "kn"))
        }
        onGoHome={() => navigateTo("home")}
        onOpenPrivacy={() => navigateTo("privacy")}
      />

      <main className="mx-auto w-full max-w-xl px-4 py-6 pb-16">
        {screen === "home" && (
          <HomeScreen
            lang={lang}
            onStart={() => navigateTo("choose")}
            onOpenPrivacy={() => navigateTo("privacy")}
          />
        )}

        {screen === "choose" && (
          <ChooseFormScreen
            lang={lang}
            forms={SAMPLE_FORMS}
            onSelectForm={handleSelectForm}
            onBack={() => navigateTo("home")}
          />
        )}

        {screen === "fill" && selectedForm && (
          <GuidedFillScreen
            lang={lang}
            form={selectedForm}
            stepIndex={stepIndex}
            answers={answers}
            skippedFields={skippedFields}
            demoMode={demoMode}
            hasSarvam={hasSarvam}
            onChangeAnswer={(fieldId, value) =>
              setAnswers((prev) => ({ ...prev, [fieldId]: value }))
            }
            onMarkSkipped={(fieldId, skipped) =>
              setSkippedFields((prev) => ({ ...prev, [fieldId]: skipped }))
            }
            onRecordAiEvent={(ev) =>
              setAiEvents((prev) => [...prev, ev])
            }
            onPrevStep={() => {
              if (stepIndex === 0) {
                navigateTo("choose");
              } else {
                setStepIndex((i) => i - 1);
              }
            }}
            onNextStep={() => {
              if (stepIndex >= selectedForm.fields.length - 1) {
                navigateTo("review");
              } else {
                setStepIndex((i) => i + 1);
              }
            }}
          />
        )}

        {screen === "review" && selectedForm && (
          <ReviewScreen
            lang={lang}
            form={selectedForm}
            answers={answers}
            skippedFields={skippedFields}
            onEditField={(index) => {
              setStepIndex(index);
              navigateTo("fill");
            }}
            onBack={() => {
              setStepIndex(selectedForm.fields.length - 1);
              navigateTo("fill");
            }}
            onClearAndStartOver={handleClearAndStartOver}
          />
        )}

        {screen === "privacy" && (
          <PrivacyScreen
            lang={lang}
            activeForm={selectedForm}
            answers={answers}
            aiEvents={aiEvents}
            onWipeAll={handleWipeAll}
            onBack={() => {
              if (
                (previousScreen === "fill" || previousScreen === "review") &&
                !selectedForm
              ) {
                navigateTo("home");
              } else {
                navigateTo(previousScreen);
              }
            }}
          />
        )}
      </main>
    </div>
  );
}
