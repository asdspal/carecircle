# CareCircle

Private hybrid-AI caregiver command center built with **Firebase AI Logic** (`ONLY_ON_DEVICE` Gemini Nano via Chrome Prompt API + explicit per-action `ONLY_IN_CLOUD` Gemini fallback), **App Check**, **Cloud Firestore**, **Firebase Authentication**, **Remote Config**, and **Firebase Hosting**.

- **Hosted Demo:** https://fbailogic26vrt-3067.web.app (boots credential-free on synthetic fixtures; zero real PHI)
- **License:** Apache-2.0 (`LICENSE`)

## Architecture & Privacy Model

1. **On-Device First (`InferenceMode.ONLY_ON_DEVICE`):**
   - CareCircle never uses `PREFER_ON_DEVICE` silent fallback.
   - Documents are extracted locally first (`pdfjs-dist` text layer, `tesseract.js` WASM OCR, or paste), confirmed by the user, and summarized/structured on-device in IndexedDB (`idb`) with an offline inverted search index.
2. **Explicit Per-Action Cloud Consent (`InferenceMode.ONLY_IN_CLOUD`):**
   - Long documents (`>3,000` words), unavailable on-device models, or cross-document tasks prompt an explicit consent dialog showing the exact text to be sent before calling cloud Gemini.
   - Protected by **Firebase App Check**, a **Remote Config** kill switch (`cloud_inference_enabled`), and a 2-failure session circuit breaker.
3. **Deterministic EOB/Bill Reconciliation:**
   - `@carecircle/shared-reconcile` computes line-level mismatches in exact integer cents (zero LLM-invented digits), evaluates 5 innocent billing explanations, and generates a factual non-advice inquiry script.
4. **Safety Boundaries:**
   - Explains and organizes only — never diagnoses, triages, or computes medication dosages.

## Setup & Verification

```bash
pnpm install --frozen-lockfile
pnpm -w run typecheck
pnpm -w run lint
pnpm -w run test
pnpm --filter @carecircle/web run build
```

Configure `apps/web/.env.local` from `2_system_design/.env.example` with your Firebase web config and App Check debug token, then run:

```bash
pnpm --filter @carecircle/web run dev
```
