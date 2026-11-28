# CareCircle — Stage 2 Development Blueprint: Countersign MRF Verification, Scoped Monthly Tile Sync & Policy Watch

> **SCOPE & PHASE NOTICE:**
> This document is the **Stage 2 (Post-Hackathon) Development Blueprint** for CareCircle.
> It is **out of scope for the Stage 1 `#BuildHybridAI` hackathon submission (`M0`–`M7`, Nov 30, 2026)** and does not alter the locked Stage 1–3 hackathon milestones (`M0`–`M7`). Stage 2 begins **after** Stage 1 submission and merges the Countersign price-transparency verification engine (`/home/pauli/wspace/meta/countersign`) natively into CareCircle (Web + Android).

---

## 1. Stage 2 Executive Summary

In **Stage 1**, CareCircle delivers the local-first family care binder, hybrid on-device/consented-cloud summarization (`ONLY_ON_DEVICE` / `ONLY_IN_CLOUD`), 2-way EOB-vs-bill reconciliation (`packages/shared-reconcile`), and consented family circle sync.

In **Stage 2**, CareCircle integrates **Countersign** directly into the Web and Android clients without sacrificing CareCircle's zero-PHI-egress privacy model or serverless architecture:
1. **Pre-Tiled Regional/NPI × Clinical-Category MRF Indexing:** Multi-gigabyte Hospital (`45 CFR § 180.50`) and Payer (`CMS-9882-F`) `.json.gz` Machine-Readable Files (MRFs) are streamed once per monthly CMS cycle in $O(1)$ memory into small static **NPI/ZIP3 × Clinical-Category tiles** (~15–40 KB each) with `(byteOffset, byteLength)` coordinates and SHA-256 Merkle proofs.
2. **Privacy-Preserving (`k`-Anonymous) Care-Profile Watchlist:** On-device extraction of the patient's **location (`ZIP3` / Facility NPI)**, **conditions/specialty**, and **drugs (`HCPCS J-codes` / `NDC`)** maps locally to coarse public tile IDs — so the client only fetches public CDN tiles and **never transmits diagnosis, medication, or billing PHI to a server**.
3. **Two-Track Deterministic Reconciliation:**
   - **Track A (Patient Balance Audit):** `Provider Bill Amount Due` vs. `EOB Patient Responsibility` (integer cents).
   - **Track B (Countersign MRF Rate Audit):** `EOB Allowed Amount` (or `Self-Pay Billed`) vs. `Payer TiC MRF Rate` and `Hospital v3.0.0 Negotiated / EDI-835 10th–50th–90th Percentiles`, with 6-state candidate disambiguation (`MATCHED`, `PARTIAL_HOSPITAL_ONLY`, `NOT_PUBLISHED_FOR_NPI`, `AMBIGUOUS_MATCH`, `INSUFFICIENT_CONTEXT`, `UNSUPPORTED_RATE_FORM`) and evidence-backed Innocent Explanation checks.
4. **Monthly Delta Sync & Congressional/CMS Policy Watch:** Monthly `cycle_manifest.json` comparison downloads only tiles whose Merkle root changed, plus a public `health-policy-watch.json` feed tracking **Tier 1 (Enacted Law / Active CMS Rules)** and **Tier 2 (Pending Congressional Bills / Proposed Rules)** matched 100% on-device against the family's care binder.

---

## 2. Stage 1 Gaps Addressed in Stage 2

| Area | Stage 1 State | Stage 2 Target |
|---|---|---|
| **Reconciliation Scope** | 2-way Bill vs. EOB on demo fixture (`packages/shared-reconcile`) | 2-Track (Track A: Bill vs. EOB; Track B: Allowed/Self-Pay vs. Payer TiC + Hospital v3.0.0 EDI-835 p10/median/p90) wired to captured records + live workbench |
| **Algorithmic Fixes** | Greedy line matching, unmatched EOB lines omitted from mismatch sum, false-positive `EFFECTIVE_DATE_DRIFT` | Deterministic key matching (`code + modifier + serviceDate`), symmetric unmatched-line reporting, MRF `effectiveDate` comparison, `BUNDLING_PACKAGING` defaults to `VERIFY` without NCCI edits |
| **Billing Extraction** | `BillLineItemSchema` / `EobLineItemSchema` unused in UI | Dedicated `BillingExtractionSchema` (kept separate from `DocumentSummaryOutputSchema` so Stage 1 clinical summary accuracy is preserved) |
| **MRF Data Ingestion** | Standalone Countersign (`vec![]` OOM bug, 3x read passes, 64 KB unbuffered `RangeReader`) | Fixed $O(1)$ streaming indexer (`tools/mrf/build_tiles.py` / Rust `io::sink()`) outputting NPI/ZIP3 × Clinical tiles + SHA-256 Merkle proofs |
| **Policy & Legislation** | Not present | Monthly public `health-policy-watch.json` matched locally against extracted drugs, conditions, and care settings (`POS 11` vs. `POS 22`) |

---

## 3. Stage 2 System Architecture

```text
+-----------------------------------------------------------------------------------+
|               MONTHLY OFFLINE INGEST PIPELINE (Public Data Only)                  |
|                                                                                   |
|  1. Hospital v3.0.0 (.json.gz) + Payer TiC (.json.gz)                             |
|     └─> O(1) Streaming Indexer (Rust/Python)                                      |
|         ├─ Partition by: facility_npi / zip3 + clinical_category                  |
|         ├─ Extract: rates (cents), EDI-835 p10/p50/p90, 45 CFR §180.50 attester   |
|         └─ Compute: SHA-256 leaf hashes + Merkle tree + (byteOffset, byteLength)  |
|  2. Congress.gov + Federal Register / CMS Feeds                                   |
|     └─> health-policy-watch.json (Tier 1 Enacted vs. Tier 2 Pending Bills)        |
|                                                                                   |
|  Output -> Static CDN / Firebase Hosting:                                         |
|    /mrf/{YYYY-MM}/cycle_manifest.json   (tile Merkle roots + cycle metadata)      |
|    /mrf/{YYYY-MM}/{npi_or_zip3}/{category}.json   (~15–40 KB per tile)            |
|    /policy/{YYYY-MM}/health-policy-watch.json     (~15 KB)                        |
+-----------------------------------------------------------------------------------+
                                        |
              HTTPS GET (coarse public tiles only; ZERO PHI in URL/headers)
                                        v
+-----------------------------------------------------------------------------------+
|          CARECIRCLE CLIENT BOUNDARY (Web PWA + Android Native — On-Device)        |
|                                                                                   |
|  [1] Document Capture & BillingExtractionSchema                                   |
|      └─ Extracts: Facility NPI (Luhn 80840), ZIP3, Condition, Drugs, CPT/HCPCS    |
|  [2] On-Device Clinical-to-MRF Watchlist Mapper                                   |
|      └─ Maps locally: Condition -> DRG/CPT family; Drug -> HCPCS J-code/NDC       |
|      └─ Checks local IndexedDB/Room vs. cycle_manifest.json (downloads diffs only)|
|  [3] Two-Track Countersign Reconciler + Merkle Verifier                           |
|      ├─ Track A: Bill Due vs. EOB Patient Owes (integer cents)                    |
|      ├─ Track B: EOB Allowed (or Self-Pay) vs. Payer TiC & Hospital EDI-835       |
|      ├─ 6-State Disambiguator + 5 Innocent Explanation Checks                     |
|      └─ WebCrypto / MessageDigest SHA-256 + Merkle Proof verification             |
|  [4] On-Device Policy Matcher                                                     |
|      └─ Matches local drugs/settings against Tier 1 & Tier 2 legislative items    |
|  [5] Countersign Evidence & Inquiry Packet Export                                 |
|      └─ Printable @media print PDF + downloadable signed JSON proof bundle        |
+-----------------------------------------------------------------------------------+
```

---

## 4. Core Technical Specifications (Stage 2)

### 4.1 MRF Tile Partitioning & Cryptographic Verification
- **Primary Partition Key (`facility_npi` / `zip3`):** Tiles are partitioned by `facility_npi` (or `zip3` fallback for regional shoppable services) and `clinical_category` (`core-visits-labs`, `pulm-resp`, `cardio`, `ortho`, `j-drugs`). Never partition globally by CPT prefix alone, which causes shard bloat.
- **Tile Payload (`~15–40 KB`):** Each rate record includes:
  - Normalized integer-cent amounts (`payerRateCents`, `hospitalNegotiatedCents`, `cashPriceCents`, `p10AllowedCents`, `medianAllowedCents`, `p90AllowedCents`, `claimCount`)
  - Exact MRF coordinates (`sourceCompressedSha256`, `uncompressedSha256`, `byteOffset`, `byteLength`, `rawJsonSlice`)
  - Executive attestation (`attesterName`, `attesterTitle`, `attestationText` per `45 CFR § 180.50`)
  - Merkle inclusion proof (`leafSha256`, `merkleProof[]`) verified locally against `cycle_manifest.json` (`merkleRootSha256`).

### 4.2 Dedicated `BillingExtractionSchema` (Zero Regression to Stage 1)
- `DocumentSummaryOutputSchema` (used by the Stage 1 clinical capture & 20-doc `M6` eval gate) remains **unchanged**.
- Stage 2 introduces a separate `BillingExtractionSchema`:
  - `facilityNpi` (10-digit string validated by `isValidNpiLuhn` with `80840` prefix)
  - `facilityZip3`, `payerName`, `planLabel`, `serviceDate`, `placeOfService`
  - `billLines[]` (`description`, `billingCode`, `modifier`, `placeOfService`, `amountCents`, `serviceDate`)
  - `eobLines[]` (`description`, `billingCode`, `modifier`, `placeOfService`, `billedCents`, `allowedCents`, `patientOwesCents`, `serviceDate`)
- **Hybrid AI Path:** Local deterministic regex/table parser runs `ONLY_ON_DEVICE` by default; complex multi-column statements can optionally invoke `ONLY_IN_CLOUD` (`gemini-3.5-flash-lite`) via Stage 1's `OD-1` per-action consent dialog.

### 4.3 Two-Track Deterministic Reconciliation & Shared Test Vectors
- **Track A (`billVsEob`):** Pairs lines by `(billingCode, modifier, serviceDate)` with deterministic fallback; reports both unmatched bill lines and unmatched EOB lines so `sum(lineDifferences) === totalDifferenceCents`.
- **Track B (`mrfBenchmark`):**
  - *Insured:* Compares `eobLine.allowedCents` against `payerTicRateCents` and `hospitalMedianAllowedCents` (`p10`–`p90` band).
  - *Uninsured / Self-Pay:* Compares `billLine.amountCents` against `hospitalCashPriceCents` and `hospitalMedianAllowedCents`.
- **6-State Candidate Disambiguation:** `MATCHED`, `PARTIAL_HOSPITAL_ONLY`, `NOT_PUBLISHED_FOR_NPI`, `AMBIGUOUS_MATCH`, `INSUFFICIENT_CONTEXT`, `UNSUPPORTED_RATE_FORM`.
- **Cross-Platform Parity:** Canonical test vectors (`packages/shared-reconcile/vectors/countersign-vectors.json`) run identically in **Vitest (TypeScript)** and **JUnit (Kotlin Android)**.

### 4.4 Congressional & CMS Policy Watch (Two-Tier Guardrail)
- **Public Feed (`policy/{YYYY-MM}/health-policy-watch.json`):** Contains `itemId`, `source` (`CONGRESS_GOV` | `FEDERAL_REGISTER_CMS`), `tier` (`ENACTED_OR_FINAL_RULE` | `PENDING_BILL_OR_PROPOSED`), `stage` (`Introduced` | `Committee` | `Passed Chamber` | `Enacted`), `effectiveDate`, `affectedDrugs[]`, `affectedCodes[]`, `affectedPos[]`, `sourceUrl`, and plain-language summary.
- **Strict UX & Packet Separation:**
  - **Tier 1** items may be cited in the **Countersign Billing Inquiry Packet** alongside `45 CFR § 180.50` and No Surprises Act references.
  - **Tier 2** pending bills appear **only** in the Watchlist panel with an explicit *"Pending legislation — not yet law; no current price change"* banner and are **excluded** from dispute scripts.

---

## 5. Stage 2 Phased Milestones (`S2-M1` to `S2-M5`)

| Milestone | Scope | Key Deliverables & Exit Gate |
|---|---|---|
| **`S2-M1`: Streaming MRF Tiler & Merkle Manifest** | Fix standalone Countersign $O(N)$ RAM/read bugs; build offline NPI/ZIP3 × Clinical-Category tiler | `tools/mrf/build_tiles.py` (or Rust binary using `io::sink()`), synthetic Hospital v3.0.0 + Payer TiC `.json.gz` fixtures, `cycle_manifest.json` + Merkle proof verification tests pass |
| **`S2-M2`: Two-Track Reconciler & Shared Vectors** | Fix Stage 1 `shared-reconcile` bugs; add Track A + Track B, 6-state disambiguator, Merkle verifier | `packages/shared-reconcile` updated + `countersign-vectors.json` passing in both Vitest (Web) and JUnit (Android) |
| **`S2-M3`: `BillingExtractionSchema` & Watchlist Mapper** | Separate billing extraction schema + local Clinical-to-MRF mapper + monthly delta sync | `BillingExtractionSchema` in `shared-schemas`, local IndexedDB/Room tile store, monthly delta sync test showing unchanged tiles skipped |
| **`S2-M4`: Congressional & CMS Policy Watch** | Public `health-policy-watch.json` feed + on-device matcher + Tier 1 / Tier 2 UI separation | Policy feed generator, local matcher unit tests, UI verification that Tier 2 pending bills never leak into dispute scripts |
| **`S2-M5`: Countersign Workbench & Evidence Packet** | Interactive Web `/reconcile` & Android Compose Countersign UI + raw byte/Merkle inspector + printable PDF & signed JSON export | Zero `axe-core` WCAG 2.2 AA violations, zero PHI egress in Playwright network trace, APK build & unit tests green |

---

## 6. Non-Negotiable Stage 2 Guardrails
1. **Zero Floating-Point Money:** All currency math uses integer cents (`number` integers in TS, `Long` in Kotlin) or `Decimal` in Python tools.
2. **Zero PHI in Tile or Policy Requests:** Network requests during MRF tile sync and Policy Watch sync fetch static public files only; patient conditions, drugs, NPIs, and bill amounts stay strictly on-device unless explicitly consented via Stage 1's `OD-1` / circle-sync gates.
3. **Zero Unverified Legal Advice:** CareCircle organizes, verifies, and cites published documents; dispute scripts and policy cards remain strictly factual.
