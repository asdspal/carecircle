# Stage 2 System Requirements Document (SRD) — CareCircle Countersign

> **Phase:** Stage 2 (Post-Hackathon). Extends CareCircle (`M0`–`M7`) without weakening any Stage 1 privacy or safety invariant.

---

## 1. Functional Requirements

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| **`S2-R01`** | **$O(1)$-Memory MRF Streaming Tiler** | `tools/mrf/build_tiles.py` (or Rust indexer) streams `.json.gz` Hospital v3.0.0 and Payer TiC MRFs in constant memory (no `Vec::new()` full-file buffering) and partitions outputs into a 2-level `zip3` + 256-bucket (`sha256(npi + "::" + code)[0:2]`) layout, emitting one row per source MRF entry (`HOSPITAL_V3` or `PAYER_TIC`). |
| **`S2-R02`** | **RFC 6962 Merkle & ECDSA P-256 (JCS) Manifest Provenance** | Every rate record carries `(byteOffset, byteLength)`, `rawJsonSlice`, `leafSha256`, `leafIndex`, and explicit `{ side, sha256 }` `merkleProof[]` with tile `treeSize`. Client verifies `tileSha256` (binding `attestationsByNpi`), `SHA-256(0x00 || rawJsonSlice) === leafSha256`, RFC 6962 `0x01` reconstruction, and the `ecdsaP256Signature` over RFC 8785 JCS on `cycle_manifest.json` / `zip3/manifest.json` using WebCrypto / Android `SHA256withECDSA` (API 26+). |
| **`S2-R03`** | **Two-Track Deterministic Reconciliation** | **Track A** reconciles `Bill Patient Balance Due` vs. `EOB Patient Owes` (`sum(mismatches.differenceCents) === totalDifferenceCents`, including unmatched EOB lines). **Track B** reconciles `EOB Allowed` (insured) or `Self-Pay Gross Billed` (uninsured) against `PAYER_TIC` and `HOSPITAL_V3` (`negotiated`, `cash`, `p10/median/p90`). |
| **`S2-R04`** | **6-State Candidate Disambiguation** | Port `selectCandidates` (`MATCHED`, `PARTIAL_HOSPITAL_ONLY`, `NOT_PUBLISHED_FOR_NPI`, `AMBIGUOUS_MATCH`, `INSUFFICIENT_CONTEXT`, `UNSUPPORTED_RATE_FORM`), enforcing `billingClass` (`professional` vs. `institutional`), `placeOfService`, and `planLabel` matching. |
| **`S2-R05`** | **Evidence-Backed Innocent Explanations** | Fix Stage 1 bugs: `EFFECTIVE_DATE_DRIFT` compares `serviceDate` against MRF `effectiveDate` (not line-to-line bill dates); `BUNDLING_PACKAGING` defaults to `VERIFY` unless a versioned NCCI table is loaded. |
| **`S2-R06`** | **Dedicated `BillingExtractionSchema`** | Extract `facilityNpi` (Luhn `80840`), `facilityZip3`, `planLabel`, `serviceDate`, `billingClass`, `billingCodeType` (`CPT`/`HCPCS`/`MS-DRG`/`NDC`/`RC`), `grossBilledCents`, and `patientBalanceDueCents` via local deterministic parser (`ONLY_ON_DEVICE`) or consented `gemini-3.5-flash-lite` (`ONLY_IN_CLOUD`), leaving `DocumentSummaryOutputSchema` untouched. |
| **`S2-R07`** | **$k$-Anonymous Watchlist & Monthly Delta Sync** | On-device mapper computes `zip3` + `sha256(npi + "::" + code)[0:2]` locally and fetches only coarse `/mrf/{YYYY-MM}/zip3-{NNN}/bucket-{00..ff}.json` tiles whose `tileSha256` / `merkleRootSha256` changed. Client validates `Content-Type: application/json` + Zod schema before caching (blocking Firebase SPA `200 text/html` fallbacks). |
| **`S2-R08`** | **Two-Tier Congressional & CMS Policy Watch** | Match public `health-policy-watch.json` on-device against local drugs, codes, and POS. **Tier 1** (`ENACTED_OR_FINAL_RULE`) may be cited in dispute packets; **Tier 2** (`PENDING_BILL_OR_PROPOSED`) displays a non-enacted watchlist banner and is excluded from dispute scripts. |
| **`S2-R09`** | **Cross-Platform Shared Test Vectors** | Canonical `packages/shared-reconcile/vectors/countersign-vectors.json` passes identically in Vitest (Web) and JUnit (Android). |
| **`S2-R10`** | **Evidence & Inquiry Packet Export** | Web `/reconcile` exports a `@media print` PDF packet and a downloadable **Manifest-Signed & Merkle-Verified JSON Proof Bundle** containing Track A/B figures, `45 CFR § 180.50` attestation, Merkle proofs, and Tier 1 citations. |

---

## 2. Non-Functional & Privacy Invariants

1. **Zero Float Money (`NFR-S2-01`):** All currency storage and math uses integer cents (`number` integer in TS, `Long` in Kotlin, `Decimal` in Python).
2. **Zero PHI or Raw NPI Egress (`NFR-S2-02`):** Tile sync and Policy Watch requests are static `GET` requests for coarse public paths (`/mrf/{cycle}/zip3-{NNN}/bucket-{00..ff}.json`, `/policy/{cycle}/health-policy-watch.json`). Raw NPIs, patient names, diagnoses, drugs, and bill figures never appear in URLs, headers, or POST bodies.
3. **Sign-Out Purge Parity (`NFR-S2-03`):** Signing out (`M4.11`) wipes all cached IndexedDB / Android Room MRF tiles, `zip3` manifests, policy watch caches, and saved reconciliation bundles, leaving nothing readable behind.
4. **Zero Boot Regression (`NFR-S2-04`):** Opening `/` in judge/demo mode continues to issue **zero** external network requests; MRF/Policy tiles load lazily on `/reconcile` or explicit user sync.
5. **WCAG 2.2 AA (`NFR-S2-05`):** All new Countersign UI panels (Track A/B tables, Merkle Proof inspector, Policy Watch cards) must pass `axe-core` with 0 violations.
