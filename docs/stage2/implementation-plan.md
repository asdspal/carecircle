# Stage 2 Implementation Plan — CareCircle Countersign (`S2-M1` to `S2-M5`)

> **Phase:** Stage 2 (Post-Hackathon, begins after Nov 30, 2026 submission).
> **Estimated Effort:** ~14–18 hours across 5 milestones (15 atomic steps).

---

## `S2-M1`: Streaming MRF Tiler & Merkle Manifest (~3.5 h)
- **`S2-M1.1` — Synthetic Hospital v3.0.0 & Payer TiC `.json.gz` Generator**
  - Files: `tools/mrf/generate_synthetic_mrfs.py`, `packages/shared-eval/mrf-fixtures/`
  - Red/Green test: `python3 tools/mrf/generate_synthetic_mrfs.py --verify` produces valid `.json.gz` fixtures with `45 CFR § 180.50` CEO attestation block and EDI-835 percentiles.
- **`S2-M1.2` — $O(1)$-Memory Streaming Indexer & Merkle Builder**
  - Files: `tools/mrf/build_tiles.py` (uses streaming `gzip` + `hashlib.sha256` without loading uncompressed files into RAM)
  - Red/Green test: `python3 tools/mrf/build_tiles.py --selftest` verifies exact `(byteOffset, byteLength)` extraction against `gzip -dc` and valid Merkle inclusion proofs.
- **`S2-M1.3` — Generate Static Demo Tiles & Manifest**
  - Files: `apps/web/public/mrf/2026-11/cycle_manifest.json`, `apps/web/public/mrf/2026-11/npi-1234567893/*.json`
  - Verification: `python3 tools/mrf/verify_tiles.py --manifest apps/web/public/mrf/2026-11/cycle_manifest.json` exits `0`.

## `S2-M2`: Two-Track Reconciler & Shared Vectors (~3.5 h)
- **`S2-M2.1` — Canonical Shared Test Vectors**
  - File: `packages/shared-reconcile/vectors/countersign-vectors.json`
  - Covers: `MATCHED` (insured + uninsured), `PARTIAL_HOSPITAL_ONLY`, `AMBIGUOUS_MATCH`, `INSUFFICIENT_CONTEXT`, `NOT_PUBLISHED_FOR_NPI`, unmatched EOB line sum invariant, `EFFECTIVE_DATE_DRIFT`.
- **`S2-M2.2` — Upgrade `packages/shared-reconcile` (Track A + Track B + Merkle Verifier)**
  - Files: `packages/shared-reconcile/src/{index.ts,merkle.ts,matching.ts,index.spec.ts}`
  - Red/Green test: `pnpm --filter @carecircle/shared-reconcile test` passes all vector assertions and WebCrypto/Node SHA-256 Merkle proof tests.
- **`S2-M2.3` — Kotlin Port & Vector Parity on Android**
  - Files: `apps/android/app/src/main/java/com/carecircle/app/reconcile/CountersignEngine.kt`, `SchemaAndReconcileTest.kt`
  - Red/Green test: `./gradlew :app:testDebugUnitTest --no-daemon` passes the exact `countersign-vectors.json` suite.

## `S2-M3`: `BillingExtractionSchema` & Monthly Delta Sync (~3.5 h)
- **`S2-M3.1` — Add `BillingExtractionSchema` Without Modifying `DocumentSummaryOutputSchema`**
  - Files: `packages/shared-schemas/src/{billing.ts,index.ts}`, `apps/web/src/services/billingExtractor.ts`
  - Verification: `pnpm -w run eval` (20-doc Stage 1 gate) remains `1.0000 PASS`; new billing extractor unit tests pass.
- **`S2-M3.2` — On-Device Clinical-to-MRF Watchlist Mapper**
  - File: `packages/shared-reconcile/src/watchlist.ts`
  - Maps local `{zip3, facilityNpi, conditions, drugs}` to coarse tile IDs (`core-visits-labs`, `pulm-resp`, `j-drugs`) with zero network calls.
- **`S2-M3.3` — Local Tile Cache & Monthly Merkle-Diff Delta Sync**
  - Files: `apps/web/src/services/mrfSyncService.ts`, `apps/android/app/src/main/java/com/carecircle/app/store/MrfTileDao.kt`
  - Red/Green test: Mock `cycle_manifest.json` update with 1 changed tile + 1 unchanged tile proves only the changed tile is fetched.

## `S2-M4`: Congressional & CMS Policy Watch (~2.5 h)
- **`S2-M4.1` — Public Policy Feed & Validator**
  - Files: `apps/web/public/policy/2026-11/health-policy-watch.json`, `tools/mrf/validate_policy.py`
- **`S2-M4.2` — On-Device Policy Matcher & Tier 1/Tier 2 Guardrail**
  - Files: `packages/shared-reconcile/src/policyWatch.ts`, `policyWatch.spec.ts`
  - Red/Green test: Verifies Tier 1 enacted rules appear in dispute packet citations while Tier 2 pending bills **never** appear in `disputeScript`.

## `S2-M5`: Countersign Workbench & Evidence Packet (~3.5 h)
- **`S2-M5.1` — Web `/reconcile` Countersign Workbench & Raw Byte/Merkle Inspector**
  - Files: `apps/web/src/screens/Reconcile.tsx`, `apps/web/src/components/MerkleInspector.tsx`
  - Features: Captured EOB/Bill picker, editable NPI/CPT/POS/Plan workbench with live Luhn `80840` & CPT badges, Track A + Track B tables (EDI-835 `p10/median/p90`), CEO Attestation card, and Policy Watch panel.
- **`S2-M5.2` — Printable Evidence Packet (`@media print`) & Signed JSON Export**
  - Files: `apps/web/src/styles/app.css` (`@media print`), `apps/web/src/services/packetExport.ts`
- **`S2-M5.3` — Android Compose Countersign Screen**
  - File: `apps/android/app/src/main/java/com/carecircle/app/MainActivity.kt`
- **`S2-M5.4` — Full Stage 2 Regression Gate**
  - Verification: `pnpm -w run typecheck && pnpm -w run lint && pnpm -w run test`, Playwright + `axe-core` WCAG 2.2 AA (`0` violations, `0` PHI requests on boot/sync), `python3 tools/scorer/scan_surfaces.py --repo .`, and `./gradlew :app:testDebugUnitTest :app:assembleDebug --no-daemon`.
