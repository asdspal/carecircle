# Stage 2 Implementation Plan — CareCircle Countersign (`S2-M0` to `S2-M5`)

> **Phase:** Stage 2 (Post-Hackathon, begins after Nov 30, 2026 submission).
> **Estimated Effort:** ~24–30 hours across 6 milestones (16 atomic steps).

---

## `S2-M0`: Stage 1 Freeze & Branch Setup (~0.5 h)
- **`S2-M0.1` — Freeze Stage 1 Hackathon Submission**
  - Tag `v1.0.0-stage1` on `main` after final Stage 1 deploy & Devpost filing.
  - Create branch `feat/stage2-countersign` for all Stage 2 work so Stage 1 stays clean for judges.

## `S2-M1`: Streaming MRF Tiler & Signed Manifest (~5–6 h)
- **`S2-M1.1` — Synthetic Hospital v3.0.0 & Payer TiC `.json.gz` Generator**
  - Files: `tools/mrf/generate_synthetic_mrfs.py`, `packages/shared-eval/mrf-fixtures/`
  - Red/Green test: `python3 tools/mrf/generate_synthetic_mrfs.py --verify` produces separate Hospital v3.0.0 (`45 CFR § 180.50` attestation + EDI-835 percentiles) and Payer TiC `.json.gz` fixtures.
- **`S2-M1.2` — $O(1)$-Memory Streaming Indexer, RFC 6962 Merkle & ECDSA P-256 Signer**
  - Files: `tools/mrf/build_tiles.py` (streaming `gzip` + `hashlib.sha256`, 2-level `zip3` + `sha256(npi + "::" + code)[0:2]` 256-bucket partition, one row per source MRF entry, `tileSha256`, RFC 6962 `0x00`/`0x01` Merkle proofs with `treeSize` + `{ side, sha256 }`, and ECDSA P-256 signature over RFC 8785 JCS).
  - Red/Green test: `python3 tools/mrf/build_tiles.py --selftest` verifies exact `(byteOffset, byteLength)` extraction against `gzip -dc`, `tileSha256`, RFC 6962 proofs, and ECDSA P-256 signature verification.
- **`S2-M1.3` — Generate Static Demo Tiles for Web & Android Offline Assets**
  - Files: `apps/web/public/mrf/2026-11/...`, `apps/android/app/src/main/assets/mrf/2026-11/...`
  - Verification: `python3 tools/mrf/verify_tiles.py --manifest apps/web/public/mrf/2026-11/cycle_manifest.json` exits `0` and confirms Web + Android assets match byte-for-byte.

## `S2-M2`: Two-Track Reconciler & Shared Vectors (~5–6 h)
- **`S2-M2.1` — Canonical Shared Test Vectors**
  - File: `packages/shared-reconcile/vectors/countersign-vectors.json`
  - Covers: `MATCHED` (insured + uninsured), `PARTIAL_HOSPITAL_ONLY`, `AMBIGUOUS_MATCH` (e.g., `professional` vs. `institutional`), `INSUFFICIENT_CONTEXT`, `NOT_PUBLISHED_FOR_NPI`, unmatched EOB line sum invariant, `EFFECTIVE_DATE_DRIFT`, and RFC 6962 Merkle + ECDSA P-256 (JCS) vectors.
- **`S2-M2.2` — Upgrade `packages/shared-reconcile` (Track A + Track B + RFC 6962/ECDSA P-256 Verifier)**
  - Files: `packages/shared-reconcile/src/{index.ts,merkle.ts,matching.ts,index.spec.ts}`
  - Red/Green test: `pnpm --filter @carecircle/shared-reconcile test` passes all vector assertions.
- **`S2-M2.3` — Kotlin Port & Vector Parity on Android**
  - Files: `apps/android/app/src/main/java/com/carecircle/app/reconcile/CountersignEngine.kt`, `SchemaAndReconcileTest.kt`
  - Red/Green test: `./gradlew :app:testDebugUnitTest --no-daemon` passes the exact `countersign-vectors.json` suite.

## `S2-M3`: `BillingExtractionSchema`, Delta Sync & Sign-Out Purge (~5–6 h)
- **`S2-M3.1` — Add `BillingExtractionSchema` Without Modifying `DocumentSummaryOutputSchema`**
  - Files: `packages/shared-schemas/src/{billing.ts,index.ts}`, `apps/web/src/services/billingExtractor.ts`
  - Supports `CPT`, `HCPCS`, `MS-DRG`, `NDC`, `RC`, `billingClass`, `grossBilledCents`, and `patientBalanceDueCents`.
  - Verification: `pnpm -w run eval` (20-doc Stage 1 gate) remains `1.0000 PASS`.
- **`S2-M3.2` — On-Device $k$-Anonymous Watchlist Mapper**
  - File: `packages/shared-reconcile/src/watchlist.ts`
  - Maps `{zip3, facilityNpi, conditions, drugs}` locally to `(zip3, sha256(npi + "::" + code)[0:2])` buckets with zero raw NPIs or clinical terms in URLs.
- **`S2-M3.3` — Local Tile Cache, Monthly Delta Sync, SPA HTML Guard & Sign-Out Purge**
  - Files: `apps/web/src/services/mrfSyncService.ts`, `apps/web/src/services/authService.ts`, `apps/android/app/src/main/java/com/carecircle/app/store/MrfTileDao.kt`
  - Red/Green tests:
    1. Delta sync skips unchanged `zip3`/bucket hashes and rejects `HTTP 200 text/html` SPA fallback responses.
    2. Sign-out purge (`M4.11`) wipes all cached MRF tiles, `zip3` manifests, and saved reconciliation bundles on both Web and Android.

## `S2-M4`: Congressional & CMS Policy Watch (~3–4 h)
- **`S2-M4.1` — Public Policy Feed & Validator**
  - Files: `apps/web/public/policy/2026-11/health-policy-watch.json`, `apps/android/app/src/main/assets/policy/2026-11/health-policy-watch.json`, `tools/mrf/validate_policy.py`
- **`S2-M4.2` — On-Device Policy Matcher & Tier 1/Tier 2 Guardrail**
  - Files: `packages/shared-reconcile/src/policyWatch.ts`, `policyWatch.spec.ts`
  - Red/Green test: Verifies Tier 1 enacted rules appear in dispute packet citations while Tier 2 pending bills **never** appear in `disputeScript`.

## `S2-M5`: Countersign Workbench & Evidence Packet (~5–6 h)
- **`S2-M5.1` — Web `/reconcile` Countersign Workbench & Raw Byte/Merkle Inspector**
  - Files: `apps/web/src/screens/Reconcile.tsx`, `apps/web/src/components/MerkleInspector.tsx`
  - Features: Captured EOB/Bill picker, editable NPI/CPT/`billingClass`/POS/Plan workbench with live Luhn `80840` & code badges, Track A + Track B tables (EDI-835 `p10/median/p90`), `45 CFR § 180.50` Attestation card, and Policy Watch panel.
- **`S2-M5.2` — Printable Evidence Packet (`@media print`) & Manifest-Signed JSON Export**
  - Files: `apps/web/src/styles/app.css` (`@media print`), `apps/web/src/services/packetExport.ts`
- **`S2-M5.3` — Android Compose Countersign Screen**
  - File: `apps/android/app/src/main/java/com/carecircle/app/MainActivity.kt`
- **`S2-M5.4` — Full Stage 2 Regression Gate**
  - Verification: `pnpm -w run typecheck && pnpm -w run lint && pnpm -w run test`, Playwright + `axe-core` WCAG 2.2 AA (`0` violations, `0` PHI/raw-NPI requests on boot/sync), `python3 tools/scorer/scan_surfaces.py --repo .`, and `./gradlew :app:testDebugUnitTest :app:assembleDebug --no-daemon`.
