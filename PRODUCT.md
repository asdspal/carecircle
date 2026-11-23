# CareCircle — Product Context

- **What it is:** A private, offline-first caregiver command center for managing an aging parent's health paperwork — summarizing discharge packets and visit notes on-device (`ONLY_ON_DEVICE`), organizing medications and deadlines, reconciling EOBs against medical bills in exact cents, and syncing derived records with family via explicit consent.
- **Primary users:** Adult-child family caregivers coordinating care (often stressed, one-handed, in hospital dead zones) and hackathon judges evaluating multi-platform hybrid AI on desktop Chrome.
- **Mode:** Operate (working tool — scanability, calm clarity, tabular precision for money/dates, explicit privacy boundaries).
- **Hard constraints:**
  - `ONLY_ON_DEVICE` default; explicit per-action consent dialog (`OD-1`) showing exact text before any `ONLY_IN_CLOUD` call.
  - Explain and organize only: never diagnose, triage, or compute medication dosages.
  - Credential-free demo boot on synthetic data; WCAG 2.2 AA contrast + 44px touch targets; light & dark themes.
