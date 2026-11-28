# Stage 2 System Requirements Document (SRD) — CareCircle Countersign

> **Phase:** Stage 2 (Post-Hackathon). Extends CareCircle (`M0`–`M7`) without weakening any Stage 1 privacy or safety invariant.

---

## 1. Functional Requirements

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| **`S2-R01`** | **$O(1)$-Memory MRF Streaming Tiler** | `tools/mrf/build_tiles.py` (or Rust indexer) streams `.json.gz` Hospital v3.0.0 and Payer TiC MRFs in constant memory (no `Vec::new()` full-file buffering) and partitions outputs by `facility_npi` / `zip3` × `clinical_category`. |
| **`S2-R02`** | **Cryptographic Merkle & Byte-Offset Provenance** | Every rate record carries `(byteOffset, byteLength)`, `rawJsonSlice`, `leafSha256`, and `merkleProof[]`. Client verifies `SHA-256(rawJsonSlice) === leafSha256` and `verifyMerkleProof(...) === cycle_manifest.merkleRootSha256` using WebCrypto / `MessageDigest`. |
| **`S2-R03`** | **Two-Track Deterministic Reconciliation** | **Track A** reconciles `Bill` vs. `EOB Patient Owes` (`sum(mismatches.differenceCents) === totalDifferenceCents`, including unmatched EOB lines). **Track B** reconciles `EOB Allowed` (insured) or `Self-Pay Billed` (uninsured) against `Payer TiC` and `Hospital EDI-835 p10/median/p90`. |
| **`S2-R04`** | **6-State Candidate Disambiguation** | Port `selectCandidates` (`MATCHED`, `PARTIAL_HOSPITAL_ONLY`, `NOT_PUBLISHED_FOR_NPI`, `AMBIGUOUS_MATCH`, `INSUFFICIENT_CONTEXT`, `UNSUPPORTED_RATE_FORM`). Never silently pick a rate when POS/plan/billing-class context is missing or ambiguous. |
| **`S2-R05`** | **Evidence-Backed Innocent Explanations** | Fix Stage 1 bugs: `EFFECTIVE_DATE_DRIFT` compares `serviceDate` against MRF `effectiveDate` (not line-to-line bill dates); `BUNDLING_PACKAGING` defaults to `VERIFY` unless a versioned NCCI table is loaded. |
| **`S2-R06`** | **Dedicated `BillingExtractionSchema`** | Extract `facilityNpi` (Luhn `80840`), `facilityZip3`, `planLabel`, `serviceDate`, and `lines[]` via local deterministic parser (`ONLY_ON_DEVICE`) or consented `gemini-3.5-flash-lite` (`ONLY_IN_CLOUD`), leaving `DocumentSummaryOutputSchema` untouched. |
| **`S2-R07`** | **$k$-Anonymous Watchlist & Monthly Delta Sync** | On-device mapper translates local location (`ZIP3`/`NPI`), conditions, and drugs (`HCPCS J-codes`/`NDC`) into coarse public tile IDs. Monthly sync fetches `cycle_manifest.json` and downloads **only** tiles whose `merkleRootSha256` changed. |
| **`S2-R08`** | **Two-Tier Congressional & CMS Policy Watch** | Match public `health-policy-watch.json` on-device against local drugs, CPT/HCPCS codes, and POS. **Tier 1** (`ENACTED_OR_FINAL_RULE`) may be cited in dispute packets; **Tier 2** (`PENDING_BILL_OR_PROPOSED`) displays a non-enacted watchlist banner and is excluded from dispute scripts. |
| **`S2-R09`** | **Cross-Platform Shared Test Vectors** | Canonical `packages/shared-reconcile/vectors/countersign-vectors.json` passes identically in Vitest (Web) and JUnit (Android). |
| **`S2-R10`** | **Evidence & Inquiry Packet Export** | Web `/reconcile` exports a `@media print` PDF packet and a downloadable signed `.json` proof bundle containing Track A/B figures, `45 CFR § 180.50` attestation, Merkle proof, and Tier 1 citations. |

---

## 2. Non-Functional & Privacy Invariants

1. **Zero Float Money (`NFR-S2-01`):** All currency storage and math uses integer cents (`number` integer in TS, `Long` in Kotlin, `Decimal` in Python).
2. **Zero PHI Egress (`NFR-S2-02`):** Tile sync and Policy Watch requests are static `GET` requests for coarse public paths (`/mrf/{cycle}/{npi_or_zip3}/{category}.json`, `/policy/{cycle}/health-policy-watch.json`). No query parameters, headers, or POST bodies may carry patient names, diagnoses, drugs, or bill figures.
3. **Zero Boot Regression (`NFR-S2-03`):** Opening `/` in judge/demo mode continues to issue **zero** external network requests; MRF/Policy tiles load lazily on `/reconcile` or explicit user sync.
4. **WCAG 2.2 AA (`NFR-S2-04`):** All new Countersign UI panels (Track A/B tables, Merkle Proof inspector, Policy Watch cards) must pass `axe-core` with 0 violations.
