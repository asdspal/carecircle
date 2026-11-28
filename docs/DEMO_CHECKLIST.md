# CareCircle Demo Checklist (M7.4)

Verified scenarios on the delivered **Web + Android** rung (`OD-2`).

| Scenario | Status | Evidence | Date | Observation |
|---|---|---|---|---|
| Credential-free demo boot & offline capture | PASS | `apps/web/e2e/app.spec.ts` | 2026-11-28 | Boots with zero Firestore/Auth requests, renders `source: on-device` badge, stores manual capture offline across reload. |
| Deterministic EOB vs. bill reconciliation ($340.00) | PASS | `packages/shared-reconcile/src/index.spec.ts` | 2026-11-28 | Exact integer-cent mismatch ($340.00), 5 Innocent Explanation checks (`MODIFIER_VARIANCE` .. `EFFECTIVE_DATE_DRIFT`), factual dispute script. |
| Firestore security rules (6 negative cases + demo viewer) | PASS | `tests/rules/rules.test.ts` | 2026-11-28 | 9/9 emulator tests pass (owner, invite accept, demo viewer read, and all 6 negative deny cases). |
| 20-document evaluation gate & safety surface scan | PASS | `tools/scorer/out/latest.json` | 2026-11-28 | 20/20 synthetic documents pass >= 0.90 accuracy gate with 0 banned medical claims and 0 PHI hits. |
| Reading-level band check (6, 9, 10) | PASS | `tools/scorer/reading_level.py` | 2026-11-28 | 5/5 synthetic documents pass monotonic Flesch-Kincaid bands (`child <= 6`, `plain 6-9`, `detailed >= 10`). |
| Accessibility scan (WCAG 2.2 AA via axe-core) | PASS | `apps/web/e2e/app.spec.ts` | 2026-11-28 | Zero `axe-core` WCAG 2.2 AA violations across `/`, `/capture`, and `/reconcile`. |
| Android Compose hybrid client build | PASS | `apps/android/app/build/outputs/apk/debug/app-debug.apk` | 2026-11-28 | Debug APK built (59 MB) with Firebase AI hybrid client, ML Kit OCR, PdfRenderer, and Room local store. |
