# Stage 2 Spec & Plan Review Changelog

**Date:** 2026-11-28  
**Files Updated:**
- [STAGE2_COUNTERSIGN_BLUEPRINT.md](file:///home/pauli/wspace/devpost/buildhybrid/carecircle/docs/STAGE2_COUNTERSIGN_BLUEPRINT.md)
- [contracts-and-schemas.md](file:///home/pauli/wspace/devpost/buildhybrid/carecircle/docs/stage2/contracts-and-schemas.md)
- [srd.md](file:///home/pauli/wspace/devpost/buildhybrid/carecircle/docs/stage2/srd.md)
- [implementation-plan.md](file:///home/pauli/wspace/devpost/buildhybrid/carecircle/docs/stage2/implementation-plan.md)

---

## Issues Found & Fixed

1. **$k$-Anonymity Leak in CDN Tile URLs (Critical):**
   - *Before:* Tile paths exposed both the raw facility NPI and clinical specialty (`/mrf/2026-11/npi-1234567893/pulm-resp.json`), contradicting Guardrail #2.
   - *Fixed:* Partitioned CDN tiles by `zip3` + 1-hex prefix of `SHA-256(npi)` (`/mrf/2026-11/zip3-972/bucket-a.json`). Raw NPIs and clinical categories are resolved strictly on-device after download.

2. **One `provenance` Object Covering Two Different MRF Files (Critical):**
   - *Before:* A single `rates[]` item merged `PAYER_TIC` and `HOSPITAL_V3` figures while storing only one `provenance` block.
   - *Fixed:* Enforced one `rates[]` row per source MRF entry (`HOSPITAL_V3` or `PAYER_TIC`) so every `(sourceUrl, byteOffset, byteLength, rawJsonSlice, leafSha256)` maps 1-to-1 to a single `.json.gz` file.

3. **Underspecified Merkle Proof & Unanchored Manifest Signature (Critical):**
   - *Before:* `merkleProof[]` lacked `leafIndex` and RFC 6962 domain separation, and `cycle_manifest.json` had no cryptographic signature while `S2-R10` claimed a *"signed `.json` proof bundle"*.
   - *Fixed:* Specified RFC 6962 hashing (`0x00` leaf / `0x01` internal node) + `leafIndex`, added `ed25519Signature` + `signingKeyId` to `cycle_manifest.json` and `zip3/manifest.json`, and renamed the client export *"Manifest-Signed & Merkle-Verified JSON Proof Bundle"*.

4. **Blueprint vs. Contracts Mismatch on `BillingExtractionSchema` & Code Regex (High):**
   - *Before:* The blueprint listed `billLines[]`/`eobLines[]` while `contracts-and-schemas.md` used `lines[]`, `billedCents` conflated gross charges with patient balance due, and the `billingCode` regex rejected `MS-DRG` and `NDC` codes.
   - *Fixed:* Unified both documents on `BillingExtractionSchema` with `grossBilledCents`, `patientBalanceDueCents`, `allowedCents`, `patientOwesCents`, `billingCodeType` (`CPT` | `HCPCS` | `MS-DRG` | `NDC` | `RC`), and widened validation regex.

5. **Missing `billingClass` (`professional` vs. `institutional`) (High):**
   - *Before:* `BillingLineExtractedSchema` and `TrackBMrfComparison` omitted `billingClass`, risking false comparisons between professional fees and facility fees.
   - *Fixed:* Added `billingClass` to `BillingLineExtractedSchema`, `/reconcile` inputs, `TrackBMrfComparison`, and the shared test vectors.

6. **Sign-Out Purge Gap (`M4.11`) & Firebase SPA `200 text/html` Rewrite Trap (High):**
   - *Before:* Cached MRF tiles/reconciliations were omitted from sign-out purge, and `firebase.json`'s `** -> /index.html` rewrite could poison tile caches with `200 text/html` on missing tiles.
   - *Fixed:* Added mandatory MRF/policy/reconciliation cache wipe to `M4.11` sign-out (`NFR-S2-03`, `S2-M3.3`) and required `Content-Type: application/json` + Zod validation before caching.

7. **Flat `cycle_manifest.json` National Scaling Bloat (Medium):**
   - *Before:* All US tiles lived in one top-level `tiles[]` array.
   - *Fixed:* Split into a 2-level manifest (`cycle_manifest.json` ~5 KB mapping `zip3` -> `zip3-{NNN}/manifest.json` ~10 KB).

8. **Optimistic Estimate, Missing Android Assets, and Stage-1 Freeze Gate (Medium):**
   - *Before:* `~14–18 h` estimate omitted Android `assets/mrf/` parity and a Stage-1 freeze milestone.
   - *Fixed:* Added `S2-M0` (`v1.0.0-stage1` tag + `feat/stage2-countersign` branch), added `apps/android/app/src/main/assets/{mrf,policy}/` to `S2-M1.3` / `S2-M4.1`, and adjusted the effort estimate to `~24–30 hours`.

---

## Follow-Up Defect Fixes (Pass 2, 2026-11-29)

9. **Android `minSdk = 26` Signature Compatibility & RFC 8785 JCS Canonicalization:**
   - *Before:* `Ed25519` requires Android API 33+ (throwing `NoSuchAlgorithmException` on `minSdk = 26`), and canonical JSON signing lacked a standard.
   - *Fixed:* Switched manifest signatures to `ecdsaP256Signature` (`SHA256withECDSA` / WebCrypto `ECDSA P-256 SHA-256`) over RFC 8785 (JCS) canonical JSON with the signature field omitted.

10. **4-Digit `RC` Revenue Code Regex & Track A Null Fallback:**
    - *Before:* `BillingLineExtractedSchema` enum included `'RC'`, but its regex rejected 4-digit codes and omitted the `patientBalanceDueCents ?? grossBilledCents` fallback rule.
    - *Fixed:* Added per-type `.superRefine()` validation (`RC: /^[0-9]{4}$/`) and documented the Track A fallback.

11. **`attestationsByNpi` Bound by `tileSha256`:**
    - *Before:* `zip3-{NNN}/manifest.json` only hashed `rates[]` via `merkleRootSha256`, leaving `attestationsByNpi` unhashed.
    - *Fixed:* Added `tileSha256` to `zip3-{NNN}/manifest.json` bucket entries so the signed manifest covers the full bucket file.

12. **256 Buckets (`bucket-00`..`bucket-ff`) for Metro `zip3` Scale:**
    - *Before:* 16 buckets (`bucket-0..f`) per `zip3` risked multi-MB tiles in dense metro areas.
    - *Fixed:* Keyed buckets by 2-hex prefix of `SHA-256(facilityNpi + "::" + billingCode)` (`bucket-00`..`bucket-ff`).

13. **Deterministic Non-Power-of-2 RFC 6962 Merkle Verification:**
    - *Before:* `merkleProof` used `leafIndex` parity only without `treeSize`.
    - *Fixed:* Added `treeSize` on `mrf_tile.json` and explicit `{ "side": "L" | "R", "sha256": "..." }` proof steps.
