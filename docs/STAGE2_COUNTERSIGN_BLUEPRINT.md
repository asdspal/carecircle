# CareCircle — Stage 2 Development Blueprint: Countersign MRF Verification, Scoped Monthly Tile Sync & Policy Watch

> **SCOPE & PHASE NOTICE:**
> This document is the **Stage 2 (Post-Hackathon) Development Blueprint** for CareCircle.
> It is **out of scope for the Stage 1 `#BuildHybridAI` hackathon submission (`M0`–`M7`, Nov 30, 2026)** and does not alter the locked Stage 1–3 hackathon milestones (`M0`–`M7`). Stage 2 begins **after** Stage 1 submission (tagged `v1.0.0-stage1` on `main`, developed on `feat/stage2-countersign`) and merges the Countersign price-transparency verification engine (`/home/pauli/wspace/meta/countersign`) natively into CareCircle (Web + Android).

---

## 1. Stage 2 Executive Summary

In **Stage 1**, CareCircle delivers the local-first family care binder, hybrid on-device/consented-cloud summarization (`ONLY_ON_DEVICE` / `ONLY_IN_CLOUD`), 2-way EOB-vs-bill reconciliation (`packages/shared-reconcile`), and consented family circle sync.

In **Stage 2**, CareCircle integrates **Countersign** directly into the Web and Android clients without sacrificing CareCircle's zero-PHI-egress privacy model or serverless architecture:
1. **Pre-Tiled $k$-Anonymous MRF Indexing:** Multi-gigabyte Hospital (`45 CFR § 180.50`) and Payer (`CMS-9882-F`) `.json.gz` Machine-Readable Files (MRFs) are streamed once per monthly CMS cycle in $O(1)$ memory into **2-level `zip3` + 256-bucket hashed tiles** (`/mrf/{YYYY-MM}/zip3-{NNN}/bucket-{00..ff}.json`, ~20–60 KB each) with `(byteOffset, byteLength)` coordinates, one row per source MRF entry, and RFC 6962 SHA-256 Merkle proofs anchored to an ECDSA P-256 (RFC 8785 JCS) signed `cycle_manifest.json`.
2. **Privacy-Preserving (`k`-Anonymous) Care-Profile Watchlist:** On-device extraction of the patient's **location (`ZIP3` / Facility NPI)**, **conditions/specialty**, and **drugs (`HCPCS J-codes` / `NDC`)** maps locally to coarse `zip3 + bucket-{00..ff}` paths (`SHA-256(facilityNpi + "::" + billingCode)[0:2]`) — so the client **never sends raw NPIs, diagnoses, medications, or billing PHI in CDN URLs or headers**, and filters down to the patient's specific NPI/codes locally in IndexedDB/Room after download.
3. **Two-Track Deterministic Reconciliation:**
   - **Track A (Patient Balance Audit):** `Provider Bill Patient Balance Due` vs. `EOB Patient Responsibility` (integer cents).
   - **Track B (Countersign MRF Rate Audit):** `EOB Allowed Amount` (or `Self-Pay Gross Billed`) vs. `Payer TiC MRF Rate` (`PAYER_TIC`) and `Hospital v3.0.0 Negotiated / Cash / EDI-835 10th–50th–90th Percentiles` (`HOSPITAL_V3`), matched by `billingClass` (`professional` | `institutional`) with 6-state candidate disambiguation (`MATCHED`, `PARTIAL_HOSPITAL_ONLY`, `NOT_PUBLISHED_FOR_NPI`, `AMBIGUOUS_MATCH`, `INSUFFICIENT_CONTEXT`, `UNSUPPORTED_RATE_FORM`) and evidence-backed Innocent Explanation checks.
4. **Monthly Delta Sync & Congressional/CMS Policy Watch:** Monthly 2-level `cycle_manifest.json` comparison downloads only `zip3` buckets whose Merkle root changed, plus a public `health-policy-watch.json` feed tracking **Tier 1 (Enacted Law / Active CMS Rules)** and **Tier 2 (Pending Congressional Bills / Proposed Rules)** matched 100% on-device against the family's care binder.

---

## 2. Stage 1 Gaps Addressed in Stage 2

| Area | Stage 1 State | Stage 2 Target |
|---|---|---|
| **Reconciliation Scope** | 2-way Bill vs. EOB on demo fixture (`packages/shared-reconcile`) | 2-Track (Track A: Bill Due vs. EOB Owes; Track B: Allowed/Self-Pay vs. Payer TiC + Hospital v3.0.0 EDI-835 p10/median/p90) wired to captured records + live workbench |
| **Algorithmic Fixes** | Greedy line matching, unmatched EOB lines omitted from mismatch sum, false-positive `EFFECTIVE_DATE_DRIFT` | Deterministic key matching (`code + modifier + billingClass + serviceDate`), symmetric unmatched-line reporting, MRF `effectiveDate` comparison, `BUNDLING_PACKAGING` defaults to `VERIFY` without NCCI edits |
| **Billing Extraction** | `BillLineItemSchema` / `EobLineItemSchema` unused in UI | Dedicated `BillingExtractionSchema` (`grossBilledCents`, `patientBalanceDueCents`, `billingCodeType`, `billingClass`) kept separate from `DocumentSummaryOutputSchema` |
| **MRF Data Ingestion** | Standalone Countersign (`vec![]` OOM bug, 3x read passes, 64 KB unbuffered `RangeReader`) | Fixed $O(1)$ streaming indexer (`tools/mrf/build_tiles.py` / Rust `io::sink()`) outputting 2-level `zip3` + 256-bucket tiles + RFC 6962 Merkle proofs + ECDSA P-256 (JCS) signed manifest |
| **Policy & Legislation** | Not present | Monthly public `health-policy-watch.json` matched locally against extracted drugs, codes, and care settings (`POS 11` vs. `POS 22`) |

---

## 3. Stage 2 System Architecture

```text
+-----------------------------------------------------------------------------------+
|               MONTHLY OFFLINE INGEST PIPELINE (Public Data Only)                  |
|                                                                                   |
|  1. Hospital v3.0.0 (.json.gz) + Payer TiC (.json.gz)                             |
|     └─> O(1) Streaming Indexer (Python/Rust, io::sink())                          |
|         ├─ Partition by: zip3 + 2-hex sha256(npi::code)[0:2] bucket (k-anonymous)  |
|         ├─ Emit 1 row per source MRF entry (HOSPITAL_V3 or PAYER_TIC)             |
|         └─ Build RFC 6962 Merkle tree (0x00/0x01) + ECDSA P-256 (JCS) sign root   |
|  2. Congress.gov + Federal Register / CMS Feeds                                   |
|     └─> health-policy-watch.json (Tier 1 Enacted vs. Tier 2 Pending Bills)        |
|                                                                                   |
|  Output -> Static CDN / Firebase Hosting + Android Offline Assets:                |
|    /mrf/{YYYY-MM}/cycle_manifest.json              (top-level zip3 index + sig)   |
|    /mrf/{YYYY-MM}/zip3-{NNN}/manifest.json         (tileSha256 + roots + sig)     |
|    /mrf/{YYYY-MM}/zip3-{NNN}/bucket-{00..ff}.json  (~20–60 KB per bucket)         |
|    /policy/{YYYY-MM}/health-policy-watch.json      (~15 KB)                       |
+-----------------------------------------------------------------------------------+
                                        |
       HTTPS GET (coarse zip3 + hashed bucket only; ZERO raw NPI/PHI in URL)
                                        v
+-----------------------------------------------------------------------------------+
|          CARECIRCLE CLIENT BOUNDARY (Web PWA + Android Native — On-Device)        |
|                                                                                   |
|  [1] Document Capture & BillingExtractionSchema                                   |
|      └─ Extracts: Facility NPI (Luhn 80840), ZIP3, billingClass, CPT/HCPCS/DRG/NDC|
|  [2] On-Device Clinical-to-MRF Watchlist Mapper                                   |
|      └─ Computes zip3 + sha256(npi::code)[0:2] locally; checks zip3 manifest diffs|
|      └─ Validates Content-Type: application/json + Zod schema (blocks SPA 200 HTML)|
|  [3] Two-Track Countersign Reconciler + RFC 6962 Merkle & ECDSA P-256 Verifier    |
|      ├─ Track A: Bill Balance Due vs. EOB Patient Owes (integer cents)            |
|      ├─ Track B: EOB Allowed (or Self-Pay Gross) vs. PAYER_TIC & HOSPITAL_V3      |
|      ├─ 6-State Disambiguator + 5 Innocent Explanation Checks                     |
|      └─ WebCrypto / MessageDigest SHA-256 + RFC 6962 Merkle + ECDSA P-256 verify  |
|  [4] On-Device Policy Matcher & Sign-Out Purge                                    |
|      └─ Matches local drugs/settings against Tier 1 & Tier 2; wipes tiles on logout|
|  [5] Countersign Evidence & Inquiry Packet Export                                 |
|      └─ Printable @media print PDF + Manifest-Signed & Merkle-Verified JSON bundle|
+-----------------------------------------------------------------------------------+
```

---

## 4. Core Technical Specifications (Stage 2)

### 4.1 $k$-Anonymous MRF Tile Partitioning & Cryptographic Verification
- **2-Level Manifest + 256 Hashed Bucket Partition:** Top-level `cycle_manifest.json` (~5 KB) maps each `zip3` to `/mrf/{YYYY-MM}/zip3-{NNN}/manifest.json` (~10 KB), which lists 256 `bucket-{00..ff}.json` tiles keyed by `sha256(facilityNpi + "::" + billingCode)[0:2]`, binding each bucket's full JSON via `tileSha256` (covering `attestationsByNpi`) and `merkleRootSha256`. Raw NPIs and clinical categories **never** appear in CDN URLs.
- **One Row Per Source Entry:** Each `rates[]` record represents a single MRF source (`HOSPITAL_V3` or `PAYER_TIC`) so its `provenance` (`sourceUrl`, `sourceCompressedSha256`, `uncompressedSha256`, `byteOffset`, `byteLength`, `rawJsonSlice`, `leafSha256`, `leafIndex`, `merkleProof[]`) binds 1-to-1 to one `.json.gz` file.
- **RFC 6962 Merkle + ECDSA P-256 (RFC 8785 JCS) Manifest Signature:** Leaves hash `SHA-256(0x00 || rawJsonSlice)`, internal nodes hash `SHA-256(0x01 || left || right)` using `treeSize` and explicit `{ side: 'L' | 'R', sha256 }` proof steps, and `cycle_manifest.json` / `zip3/manifest.json` carry an offline `ecdsaP256Signature` over RFC 8785 JCS canonical JSON verified against a pinned build public key (Android API 26+ & WebCrypto compatible).

### 4.2 Dedicated `BillingExtractionSchema` (Zero Regression to Stage 1)
- `DocumentSummaryOutputSchema` (used by the Stage 1 clinical capture & 20-doc `M6` eval gate) remains **unchanged**.
- Stage 2 introduces a unified `BillingExtractionSchema` (`lines[]` with `billingCodeType: 'CPT' | 'HCPCS' | 'MS-DRG' | 'NDC' | 'RC'`, `billingClass: 'professional' | 'institutional'`, `grossBilledCents`, `patientBalanceDueCents`, `allowedCents`, `patientOwesCents`).
- **Hybrid AI Path:** Local deterministic parser runs `ONLY_ON_DEVICE` by default; complex multi-column statements can optionally invoke `ONLY_IN_CLOUD` (`gemini-3.5-flash-lite`) via Stage 1's `OD-1` per-action consent dialog.

### 4.3 Two-Track Deterministic Reconciliation & Shared Test Vectors
- **Track A (`billVsEob`):** Pairs lines by `(billingCode, modifier, billingClass, serviceDate)` with deterministic fallback; reports both unmatched bill lines and unmatched EOB lines so `sum(lineDifferences) === totalDifferenceCents`.
- **Track B (`mrfBenchmark`):**
  - *Insured:* Compares `eobLine.allowedCents` against `PAYER_TIC` negotiated rate and `HOSPITAL_V3` negotiated / EDI-835 `p10`–`median`–`p90` band.
  - *Uninsured / Self-Pay:* Compares `billLine.grossBilledCents` against `HOSPITAL_V3` cash price and EDI-835 `median`.
- **6-State Candidate Disambiguation:** `MATCHED`, `PARTIAL_HOSPITAL_ONLY`, `NOT_PUBLISHED_FOR_NPI`, `AMBIGUOUS_MATCH`, `INSUFFICIENT_CONTEXT`, `UNSUPPORTED_RATE_FORM`.
- **Cross-Platform Parity:** Canonical test vectors (`packages/shared-reconcile/vectors/countersign-vectors.json`) run identically in **Vitest (TypeScript)** and **JUnit (Kotlin Android)**.

### 4.4 Congressional & CMS Policy Watch (Two-Tier Guardrail)
- **Public Feed (`policy/{YYYY-MM}/health-policy-watch.json`):** Contains `itemId`, `source`, `tier` (`ENACTED_OR_FINAL_RULE` | `PENDING_BILL_OR_PROPOSED`), `stage`, `effectiveDate`, `affectedDrugs[]`, `affectedCodes[]`, `affectedPos[]`, `sourceUrl`, and reading-level summaries.
- **Strict UX & Packet Separation:** **Tier 1** items may be cited in the Countersign Billing Inquiry Packet; **Tier 2** pending bills appear **only** in the Watchlist panel with a *"Pending legislation — not yet law"* banner and are **excluded** from dispute scripts.

---

## 5. Stage 2 Phased Milestones (`S2-M0` to `S2-M5`)

| Milestone | Scope | Key Deliverables & Exit Gate |
|---|---|---|
| **`S2-M0`: Stage 1 Freeze & Branch Setup** | Preserve Stage 1 hackathon submission untouched | Tag `v1.0.0-stage1` on `main`; branch `feat/stage2-countersign` |
| **`S2-M1`: Streaming MRF Tiler & Signed Manifest** | Fix standalone Countersign $O(N)$ RAM/read bugs; build 2-level `zip3` + 256-bucket tiler | `tools/mrf/build_tiles.py` (streaming `io::sink()`), synthetic Hospital v3.0.0 + Payer TiC `.json.gz`, RFC 6962 + ECDSA P-256 (JCS) manifest verified on Web & Android assets |
| **`S2-M2`: Two-Track Reconciler & Shared Vectors** | Fix Stage 1 `shared-reconcile` bugs; add Track A + Track B, `billingClass`, 6-state disambiguator, RFC 6962 Merkle verifier | `packages/shared-reconcile` + `countersign-vectors.json` passing in both Vitest (Web) and JUnit (Android) |
| **`S2-M3`: `BillingExtractionSchema`, Delta Sync & Purge** | Separate billing extraction schema + $k$-anonymous watchlist mapper + monthly delta sync + `M4.11` sign-out purge | `BillingExtractionSchema` in `shared-schemas`, SPA HTML guard, delta sync & sign-out wipe tests green |
| **`S2-M4`: Congressional & CMS Policy Watch** | Public `health-policy-watch.json` feed + on-device matcher + Tier 1 / Tier 2 UI separation | Policy feed validator, local matcher tests, Tier 2 exclusion verified |
| **`S2-M5`: Countersign Workbench & Evidence Packet** | Interactive Web `/reconcile` & Android Compose Countersign UI + raw byte/Merkle inspector + printable PDF & Manifest-Signed JSON export | Zero `axe-core` WCAG 2.2 AA violations, zero PHI/raw-NPI egress in Playwright trace, APK build & unit tests green |

---

## 6. Non-Negotiable Stage 2 Guardrails
1. **Zero Floating-Point Money:** All currency math uses integer cents (`number` integers in TS, `Long` in Kotlin) or `Decimal` in Python tools.
2. **Zero PHI / Raw NPI in Tile or Policy Requests:** Network requests during MRF tile sync and Policy Watch sync fetch coarse `zip3 + bucket` static files only; raw NPIs, conditions, drugs, and bill amounts stay strictly on-device unless explicitly consented via Stage 1's `OD-1` / circle-sync gates, and are wiped on sign-out (`M4.11`).
3. **Zero Unverified Legal Advice:** CareCircle organizes, verifies, and cites published documents; dispute scripts and policy cards remain strictly factual.
