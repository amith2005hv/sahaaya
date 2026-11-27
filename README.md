# FormSaathi (ಫಾರ್ಮ್‌ಸಾಥಿ)

A mobile-first, voice-first **Sample** practice web app that helps people in rural India who cannot read English understand and fill out forms step by step in plain Kannada.

Built around **Ramaiah**, a 65-year-old Kannada-speaking farmer, FormSaathi runs completely in **Demo Mode with zero API keys** and never submits data anywhere.

---

## Problem

Essential forms (pension applications, bank KYC updates, welfare requests) are frequently written in English or dense bureaucratic phrasing. Citizens who speak Kannada fluently but cannot read English often have to rely on intermediaries and share sensitive details like Aadhaar numbers, bank account numbers, or OTPs without knowing what is being asked or stored.

## Features

- **5 Clear Mobile-First Screens** (large text, `>= 48px–84px` tap targets, high contrast, icons):
  1. **Home** — Big **Start (ಪ್ರಾರಂಭಿಸಿ)** button and instant **ಕನ್ನಡ / English** toggle.
  2. **Choose Form** — Two built-in JSON sample forms labeled **Sample**:
     - `src/data/forms/old-age-pension.json` (*Sample Old Age Pension*)
     - `src/data/forms/bank-kyc.json` (*Sample Bank KYC*)
  3. **Guided Filling (`Explain → Ask → Listen → Extract → Validate → Confirm`)** — Explains each field in plain Kannada, asks one question at a time, includes **"What does this mean?" (ಇದರ ಅರ್ಥ ಏನು?)**, validates answers, and confirms before moving on.
  4. **Review** — Summary of answers with sensitive numbers masked by default, per-field editing, and a **Finish Practice (Nothing Sent)** completion state.
  5. **"What you know about me"** — Live transparency screen showing zero server/database storage, non-sensitive AI events, masked screen memory, and a one-tap **Erase Everything From Memory** button.
- **Voice Support with Typing Fallback**:
  - **Listening:** Browser Web Speech API (`kn-IN` and `en-IN`), big mic button, and clear handling for denied microphone access, silence, and unsupported browsers.
  - **Speaking:** Browser `speechSynthesis` with **Listen**, **Repeat**, **Slower (`0.72x`)**, and **Stop**. If no Kannada voice exists in the browser and `SARVAM_API_KEY` is configured on the server, plays Kannada audio via `/api/speech` and caches it in memory.
  - **Always-On Fallback:** Typing inputs, selection buttons, and Demo quick-sample buttons are always available.

---

## Setup Without Keys (Demo Mode)

FormSaathi starts immediately in **Demo Mode** with built-in sample responses and simple local extraction rules—no `.env.local` or API keys needed.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (recommended: mobile viewport such as `375px` width in browser DevTools).

---

## Setup With Keys (Optional Live AI & Sarvam TTS)

If you want Gemini dialect/natural-speech extraction and Sarvam Kannada TTS fallback:

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Add your server-side keys to `.env.local` (never commit `.env.local`):
   - `GEMINI_API_KEY`: Google AI Studio Gemini API key.
   - `GEMINI_MODEL`: Optional; defaults on the server to `gemini-3.5-flash-lite`.
   - `SARVAM_API_KEY`: Optional Sarvam AI key used only when the browser lacks a `kn-IN` voice.
3. Restart the dev server:
   ```bash
   npm run dev
   ```

All keys are read strictly inside Next.js server route handlers (`src/app/api/**`) and are never exposed in client bundles.

---

## Privacy & Safety Guarantees

- **Never Sends Sensitive PII to AI:** Fields marked `sensitive: true` (`aadhaar_number`, `bank_account_number`, `sample_otp`) and digit patterns matching Aadhaar, bank accounts, or OTPs are blocked from `/api/assist` and `/api/speech` on both client and server (`HTTP 400`).
- **Sensitive Field Consent Flow:** Before accepting voice for a sensitive field, FormSaathi explains why the field is needed, warns that the browser's speech service may process voice audio, and asks **Yes / No**:
  - **Yes:** Parses spoken digits strictly on-device (`parseDigitsOnDevice`) and masks them on screen.
  - **No:** Lets the user type privately on-device or choose **Leave for later & Continue**.
- **No Logging, No Storage, No Submissions:** Zero database, zero `localStorage`, zero logging of user input, and zero outbound form submissions. Forms carry **Sample** labels and no real government or bank logos.

---

## Known Limits

- **Sample Practice Only:** FormSaathi does not connect to or submit any real government or bank portal.
- **Browser Speech API Support:** Web Speech API (`SpeechRecognition`) is supported in Chromium-based browsers on `localhost` or HTTPS, and is unavailable in some browsers (such as Firefox) — the typing fallback remains available everywhere.
- **Demo Mode Rules:** Without `GEMINI_API_KEY`, speech extraction and `"What does this mean?"` rely on deterministic local rules rather than full LLM dialect understanding.
- **Kannada TTS Voices:** Browser `speechSynthesis` requires an installed Kannada voice on the user's OS/browser unless `SARVAM_API_KEY` is configured.
