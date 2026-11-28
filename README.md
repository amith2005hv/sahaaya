# Sahaaya (ಸಹಾಯ)

**Sahaaya is a practice demo that helps people fill forms by voice, in their own language.** It reads each question aloud in plain words, listens to the answer, reads every answer back for the person to approve, and only then opens a printable copy.

It is **not an official service**. It has no government styling or emblem, it is not connected to any government office or bank, and nothing you enter is ever submitted. Every screen carries a "Practice demo" strip and every printout carries a watermark.

> Built around one example person: Ramaiah, a 65-year-old Kannada-speaking farmer. He is a design persona, not a measured user.

## What it does

- **Eight languages:** Kannada, English, Hindi, Telugu, Tamil, Malayalam, Tulu and Bhojpuri. See [Languages](#languages) for how complete each one is.
- **Guided filling:** one question at a time — explained in plain words, read aloud, answered by voice or typing, then confirmed. Includes "What does this mean?".
- **Saved memory (name, village, family name only):** Sahaaya asks permission first. If you say yes, those three things are kept in this browser on this device and offered on the next form ("Use saved answer"). The "What you know about me" page shows what is saved and lets you delete one item or everything, or stop saving.
- **Review aloud, change by voice, approve:** the review page reads every answer aloud, lets you change any answer by voice or typing, and the printable form opens only after you press approve. Any later change cancels the approval.
- **Printable filled form:** a practice-watermarked sheet. Private numbers are hidden unless you choose to show them on that copy.
- **Photo of a blank form (Gemini):** upload a photo of an empty form and its boxes become questions. With no key, a clearly labelled **DEMO RESULT** example is shown instead — nothing is read from the photo.
- **Rate limiting** on every API route (see [Rate limits](#rate-limits)).
- **Accessibility:** large tap targets, three text sizes, strong focus outlines, typing always available as a fallback to the microphone.

## Run it (no keys needed)

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. Sahaaya starts in **Demo Mode** with no `.env` file and no keys: speech understanding uses built-in rules, "What does this mean?" uses the built-in explanation, and the photo reader shows its labelled demo example.

Other commands:

```bash
npm test          # 63 automated tests
npm run lint
npm run typecheck
npm run build && npm start
```

## Optional keys

Copy `.env.example` to `.env.local` (never commit it) and set what you want:

| Variable | What it enables | Default |
|---|---|---|
| `GEMINI_API_KEY` | Better understanding of spoken answers, "What does this mean?", reading blank-form photos | none (demo mode) |
| `GEMINI_MODEL` | Gemini model name | `gemini-3.5-flash-lite` |
| `SARVAM_API_KEY` | Spoken audio when the browser has no voice for the chosen language | none |
| `SARVAM_TTS_MODEL` | Sarvam text-to-speech model | `bulbul:v3` |
| `SARVAM_TTS_SPEAKER` | Sarvam voice | `shubh` |
| `SARVAM_STT_MODEL` | Sarvam speech-to-text model | `saarika:v2.5` |

Keys are read only inside server route handlers (`src/app/api/**`) and are never sent to the browser. The Gemini key is sent in a request header, not in the URL.

### Model names — please check before launch

Both vendors rename and retire models. On 28 Nov 2026 the official documentation pages could **not** be opened from the build environment, so the names above were checked only against search-engine copies of those pages, which disagreed with each other:

- **Gemini:** `gemini-3.5-flash-lite` appeared in the newest copies as a current Flash-Lite model, but other copies listed `gemini-3.8-flash`, `gemini-3.6-flash` and `gemini-3.1-flash-lite`. Confirm at <https://ai.google.dev/gemini-api/docs/models>.
- **Sarvam:** the old `bulbul:v2` (text-to-speech) and `saarika:v2` (speech-to-text) were replaced by `bulbul:v3` and `saarika:v2.5` in this change. Sarvam's docs also mention a newer Bulbul v4 and Saaras models. The request format for `bulbul:v3` (a single `text` field) and its default voice `shubh` were not verified against a live call. Confirm at <https://docs.sarvam.ai>.

Every name can be changed with the variables above, with no code change.

## Voice input in Brave and other browsers

Listening uses the browser's own speech recognition, which calls a Google speech service. **Brave blocks that service**, so it reports a "network" error. Sahaaya then:

1. If `SARVAM_API_KEY` is set **and the question is not a private field**: records up to 8 seconds of audio in the browser, converts it to a 16 kHz WAV file, and sends it to `/api/speech`, which asks Sarvam speech-to-text for the words. The screen says the audio was sent to Sarvam, and the "What you know about me" page lists it.
2. Otherwise (no key, or a private field such as Aadhaar, bank account or OTP): shows **"Please use Chrome, or type your answer"**. No audio is recorded or sent.

The server refuses audio unless the request says `sensitive=false`, refuses it for private fields, rate limits it, and drops any transcript that looks like a private number. The same fallback is used when you change an answer by voice on the review page.

Not tested against the real Sarvam service (no key here): the fake-network tests and a browser run with a faked server reply pass.

## Preview or app still says "Demo mode" after adding keys

The badge reads `/api/status`, which looks at the **server's** environment on every request (it is not cached). If it still says Demo mode, the server does not have the variable. Common causes:

- **`.env.local` is not committed** (and must not be), so a hosted preview never receives it. Add `GEMINI_API_KEY` and `SARVAM_API_KEY` in the host's environment-variable settings, for the **Preview** environment too, then **redeploy**: hosts apply new variables only to new deployments.
- **Local dev:** put the keys in `.env.local` (not `.env.example`), then stop and restart `npm run dev`.
- **Only a Sarvam key was added:** the badge describes Gemini ("Demo mode (no Gemini key)"); a second chip shows "Sarvam voice: on/off" for the Sarvam key.
- A key with extra quotes, spaces or a line break in the host's settings.

You can check what the server sees at `/api/status`: it shows `hasGemini` and `hasSarvam` as true or false, never the keys.

## Privacy rules (built into the code)

1. **Aadhaar numbers, bank account numbers and OTPs are never sent to AI and never saved.** They are fields marked private. For them, spoken digits are read on the device only, shown masked, never read aloud by the review page, and blocked by `/api/assist` and `/api/speech` if they ever arrive.
2. The same check also looks at free text: digits written in Devanagari, Kannada, Tamil, Telugu or Malayalam numerals, and long runs of spoken digit words, are treated as private. A model reply that looks like a private number is thrown away.
3. **Saved memory is limited to name, village and family name**, stored in this browser's `localStorage` only after permission. Anything else, or any value that looks like a private number, is refused when saving and cleaned out when loading. Memory is never sent anywhere.
4. No database, no accounts, no logging of answers. Answers live in page memory and are erased when the page is closed or you press "Erase".
5. **Server speech-to-text** (the Brave fallback above) is never used for private fields and only when a Sarvam key exists.
6. **Photos:** a photo of a blank form is sent to Gemini only when a key is set, only after you tick "this form is blank", is resized in the browser first, and is not stored. Sahaaya cannot check that a photo is really blank, so the screen warns you.

## Languages

| Language | Interface | Form questions | Listening | Spoken audio |
|---|---|---|---|---|
| Kannada, English | Complete | Complete | Browser | Browser voice, or Sarvam |
| Hindi, Telugu, Tamil, Malayalam | Complete, **first draft** | Complete, **first draft** | Browser | Browser voice, or Sarvam |
| Tulu (written in Kannada script) | Core screens; rest shows Kannada | Complete, **first draft** | Uses Kannada | Uses Kannada voice |
| Bhojpuri (Devanagari) | Core screens; rest shows Hindi | Complete, **first draft** | Uses Hindi | Uses Hindi voice |

**First draft means no native speaker has checked it.** Hindi, Telugu, Tamil, Malayalam, Tulu and Bhojpuri were written by an AI assistant and must be reviewed before real people rely on them; Tulu and Bhojpuri especially. The app shows a "draft translation" notice in those languages. Tulu and Bhojpuri have no browser speech engine of their own, so they borrow Kannada and Hindi for listening and speaking.

Translations live in `src/lib/i18n.ts` (interface) and `src/data/forms.ts` (form questions). Add a language by adding it to `src/lib/lang.ts` and both files; the tests will tell you what is missing.

## Rate limits

`src/lib/rateLimit.ts` is an in-memory sliding window per client address and per route:

| Route | Limit |
|---|---|
| `/api/assist` | 30 per minute |
| `/api/speech` | 30 per minute |
| `/api/scan` | 6 per minute |
| `/api/status` | 60 per minute |

Over the limit, a route returns HTTP 429 with a `Retry-After` header and the app shows a "please wait" message. **Limits:** counters are per server process, so they reset on restart and are not shared between instances on serverless hosting; the client address comes from `x-forwarded-for`, which can be forged unless Sahaaya runs behind a proxy you control. For a real launch use a shared store such as Redis.

## Project layout

```
src/app/api/{assist,speech,scan,status}/route.ts   API routes (all rate limited)
src/components/                                    Screens and SVG illustrations
src/data/forms.ts                                  The two practice forms, all languages
src/lib/                                           privacy, memory, rate limit, i18n, voice, scan, models
tests/                                             Automated tests (vitest)
docs/pitch-deck.pdf, docs/video-script.md          Pitch deck and demo video script
```

## Known limits

- **Practice only.** No real portal is contacted. The printout is a practice copy.
- **Never tested with real users**, and not tested with live Gemini or Sarvam keys. The Gemini and Sarvam code paths are covered by tests that fake the network, not by real calls.
- **Voice listening** uses the browser's Web Speech API, which works in Chromium-based browsers (Chrome, Edge) over HTTPS or `localhost`, and not in Firefox. Typing always works. Accuracy for rural dialects is unknown.
- **Indian-script fonts:** the app uses the fonts installed on the device. Scripts that the device cannot draw will show as empty boxes; the build environment had no Indic fonts, so non-Latin screens were verified by text checks, not by eye.
- **The illustrations** are original drawings made for this project, not photographs.
- The "photo of a blank form" reader trusts Gemini's output only after cleaning (field limit, label rules for private fields), but its questions must still be checked by the person.

## Pitch deck and video

- [`docs/pitch-deck.pdf`](docs/pitch-deck.pdf): problem, users, solution, dependencies, privacy and limits, launch plan. It states no results because none exist yet.
- [`docs/video-script.md`](docs/video-script.md): a demo video script that runs under three minutes.
