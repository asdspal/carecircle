# CareCircle — Hybrid On-Device & Consented-Cloud Family Care Binder

## Inspiration
Patients and family caregivers leave hospital discharges and clinic visits with stacks of paper instructions, medication lists, and confusing medical bills/EOBs. Cloud-only AI tools force families to upload sensitive health records to third-party servers just to read a discharge summary or spot a billing error. **CareCircle** flips that default: sensitive health documents stay **on-device by default** (`ONLY_ON_DEVICE`), and cloud inference (`ONLY_IN_CLOUD`) only runs when the user explicitly consents per action.

## What It Does
- **Local-First Document Capture & OCR (Web + Android):** Captures discharge summaries, medication lists, visit notes, EOBs, and bills via PDF text extraction, `tesseract.js` (Web), or bundled ML Kit + `PdfRenderer` (Android), gated by user confirmation of extracted text before any model call.
- **Hybrid AI Summarization & Extraction:** Uses Firebase AI Logic (`firebase/ai` on Web, `com.google.firebase:firebase-ai` on Android) with `InferenceMode.ONLY_ON_DEVICE` by default and an explicit per-action consent gate (`OD-1`) for `InferenceMode.ONLY_IN_CLOUD` (`gemini-3.5-flash-lite`), recording every inference provenance (`source: on-device`, `source: in-cloud`, or `source: manual`) in the local ledger.
- **Deterministic EOB vs. Bill Reconciliation:** Compares EOBs and provider bills using exact integer-cent arithmetic (zero LLM-invented numbers), runs 5 deterministic "Innocent Explanation" checks (`MODIFIER_VARIANCE`, `BUNDLING_PACKAGING`, `PLACE_OF_SERVICE`, `NETWORK_PLAN_TIER`, `EFFECTIVE_DATE_DRIFT`), validates NPI Luhn (`80840`) and CPT/HCPCS codes, and generates a factual, non-advice dispute script traced to source figures.
- **Three Reading Levels & Safety Boundaries:** Generates summaries across three Flesch-Kincaid reading-level bands (`child <= 6`, `plain 6-9`, `detailed >= 10`) while enforcing strict non-diagnosis / non-dosage safety rules and verbatim warning-sign display.
- **Consented Family Circle Sync:** Optional Firebase Auth + Firestore circle sharing guarded by email-matched pending invites, verified-email Firestore rules, an explicit sync-consent toggle, and ordered sign-out local purge.

## How We Built It
- **Web (`apps/web`):** React + TypeScript + Vite PWA with IndexedDB local-first storage, Firebase AI Logic (`ONLY_ON_DEVICE` / `ONLY_IN_CLOUD`), App Check, Remote Config kill switch (`cloud_inference_enabled`), and WCAG 2.2 AA accessibility.
- **Android (`apps/android`):** Jetpack Compose + Material 3 client with Firebase AI Logic, bundled ML Kit text recognition, `PdfRenderer`, and Room local database + inverted search index.
- **Shared Core (`packages/shared-*`):** Zod schemas & safety validators, versioned reading-level prompts, deterministic integer-cent reconciliation engine, and a 20-document synthetic evaluation corpus (`tools/scorer/`).

## Delivered Platforms
- **Web PWA** (React / Vite / Firebase AI Logic)
- **Android Native Client** (Jetpack Compose / Firebase AI Logic / ML Kit / Room)
*(Synthetic data only — zero real PHI is stored or transmitted.)*
