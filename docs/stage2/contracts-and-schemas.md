# Stage 2 Data Contracts & Schemas — CareCircle Countersign

> **Phase:** Stage 2 (Post-Hackathon). Does not modify locked Stage 1 schemas (`DocumentSummaryOutputSchema`).

---

## 1. Two-Level Manifest (`cycle_manifest.json` + `zip3-{NNN}/manifest.json`)

### 1.1 Top-Level `cycle_manifest.json` (`/mrf/{YYYY-MM}/cycle_manifest.json`, ~5 KB)

**Signing Rule:** `ecdsaP256Signature` signs the **RFC 8785 (JCS)** canonical JSON serialization of the object with the `ecdsaP256Signature` field omitted, using ECDSA P-256 (`SHA256withECDSA`, Android API 26+ & WebCrypto compatible).

```json
{
  "cycleId": "2026-11",
  "publishedAt": "2026-11-01T00:00:00Z",
  "schemaVersion": "2.1.0",
  "signingKeyId": "carecircle-mrf-p256-2026",
  "ecdsaP256Signature": "<base64-ecdsa-p256-over-rfc8785-jcs>",
  "policyFeed": {
    "path": "/policy/2026-11/health-policy-watch.json",
    "sha256": "<64-hex>"
  },
  "zip3Manifests": {
    "972": {
      "path": "/mrf/2026-11/zip3-972/manifest.json",
      "sha256": "<64-hex>",
      "byteSize": 3120
    }
  }
}
```

### 1.2 Regional `zip3-{NNN}/manifest.json` (`/mrf/{YYYY-MM}/zip3-972/manifest.json`, ~10 KB)

Tiles are partitioned into **256 buckets (`bucket-00`..`bucket-ff`)** by the 2-hex prefix of `SHA-256(facilityNpi + "::" + billingCode)`, preserving $k$-anonymity (no raw NPI or clinical category in the URL) while keeping each bucket `~20–60 KB`. Each entry records `tileSha256` (binding the entire file including `attestationsByNpi`) alongside `merkleRootSha256`.

```json
{
  "cycleId": "2026-11",
  "zip3": "972",
  "ecdsaP256Signature": "<base64-ecdsa-p256-over-rfc8785-jcs>",
  "buckets": [
    {
      "bucketId": "bucket-a4",
      "path": "/mrf/2026-11/zip3-972/bucket-a4.json",
      "tileSha256": "<64-hex>",
      "merkleRootSha256": "<64-hex>",
      "recordCount": 4,
      "byteSize": 4120
    }
  ]
}
```

---

## 2. `mrf_tile.json` (`/mrf/{YYYY-MM}/zip3-{NNN}/bucket-{00..ff}.json`)

**Strict Rule:** Exactly **one row per source MRF entry** (`sourceType: "HOSPITAL_V3"` or `"PAYER_TIC"`). A single row never merges two different `.json.gz` files under one `provenance` block.
**RFC 6962 Merkle Rule:** `leafSha256 = SHA-256(0x00 || utf8(rawJsonSlice))`, internal nodes `SHA-256(0x01 || left || right)`. Each `provenance` carries `leafIndex`, tile-level `treeSize`, and explicit `{ "side": "L" | "R", "sha256": "<64-hex>" }` proof steps so non-power-of-2 trees verify deterministically in TS and Kotlin.

```json
{
  "cycleId": "2026-11",
  "zip3": "972",
  "bucketId": "bucket-a4",
  "treeSize": 4,
  "merkleRootSha256": "<64-hex>",
  "attestationsByNpi": {
    "1234567893": {
      "regulation": "45 CFR § 180.50",
      "attesterName": "Dr. Jordan Ellis",
      "attesterTitle": "Chief Executive Officer, Riverbend Medical Center",
      "statement": "To the best of my knowledge and belief, the hospital standard charges are complete and accurate.",
      "byteOffset": 128,
      "byteLength": 244,
      "sha256": "<64-hex>"
    }
  },
  "rates": [
    {
      "id": "tic-99214-pos11-ppo",
      "sourceType": "PAYER_TIC",
      "npi": "1234567893",
      "providerGroupId": "pg-441",
      "billingCode": "99214",
      "billingCodeType": "CPT",
      "billingClass": "professional",
      "placeOfService": "11",
      "planLabel": "Pacific Health PPO Gold",
      "rateType": "DOLLAR",
      "negotiatedCents": 14500,
      "cashPriceCents": null,
      "p10AllowedCents": null,
      "medianAllowedCents": null,
      "p90AllowedCents": null,
      "claimCount": null,
      "effectiveDate": "2026-01-01",
      "provenance": {
        "sourceUrl": "https://example.org/mrf/2026-11/payer-tic.json.gz",
        "sourceCompressedSha256": "<64-hex>",
        "uncompressedSha256": "<64-hex>",
        "byteOffset": 4194304,
        "byteLength": 218,
        "rawJsonSlice": "{\"code\":\"99214\",\"pos\":\"11\",\"billing_class\":\"professional\",\"negotiated_rate\":145.00}",
        "leafSha256": "<64-hex>",
        "leafIndex": 2,
        "merkleProof": [
          { "side": "R", "sha256": "<64-hex-sibling-3>" },
          { "side": "L", "sha256": "<64-hex-node-0-1>" }
        ]
      }
    },
    {
      "id": "hosp-99214-pos11-ppo",
      "sourceType": "HOSPITAL_V3",
      "npi": "1234567893",
      "providerGroupId": null,
      "billingCode": "99214",
      "billingCodeType": "CPT",
      "billingClass": "professional",
      "placeOfService": "11",
      "planLabel": "Pacific Health PPO Gold",
      "rateType": "DOLLAR",
      "negotiatedCents": 15200,
      "cashPriceCents": 13500,
      "p10AllowedCents": 12800,
      "medianAllowedCents": 14800,
      "p90AllowedCents": 17500,
      "claimCount": 412,
      "effectiveDate": "2026-01-01",
      "provenance": {
        "sourceUrl": "https://example.org/mrf/2026-11/hospital-v3.json.gz",
        "sourceCompressedSha256": "<64-hex>",
        "uncompressedSha256": "<64-hex>",
        "byteOffset": 8388608,
        "byteLength": 264,
        "rawJsonSlice": "{\"code\":\"99214\",\"cash\":135.00,\"negotiated\":152.00,\"p10\":128.00,\"p50\":148.00,\"p90\":175.00}",
        "leafSha256": "<64-hex>",
        "leafIndex": 3,
        "merkleProof": [
          { "side": "L", "sha256": "<64-hex-sibling-2>" },
          { "side": "L", "sha256": "<64-hex-node-0-1>" }
        ]
      }
    }
  ]
}
```

---

## 3. `BillingExtractionSchema` (`packages/shared-schemas`)

Dedicated schema for bill/EOB capture so `DocumentSummaryOutputSchema` stays untouched. Supports `CPT`, `HCPCS`, `MS-DRG` (3-digit), `NDC` (10/11-digit or hyphenated), and `RC` (4-digit revenue code), plus `billingClass` and distinct `grossBilledCents` vs. `patientBalanceDueCents`.

**Track A Balance Fallback Rule:** When `docKind === 'bill'` and `patientBalanceDueCents` is `null` (single-column clinic/self-pay bill), Track A deterministically uses `billBalanceDueCents = patientBalanceDueCents ?? grossBilledCents`.

```ts
import { z } from 'zod';

export const BillingCodeTypeSchema = z.enum(['CPT', 'HCPCS', 'MS-DRG', 'NDC', 'RC']);
export const BillingClassSchema = z.enum(['professional', 'institutional']);

const CODE_REGEX_BY_TYPE: Record<z.infer<typeof BillingCodeTypeSchema>, RegExp> = {
  CPT: /^[0-9]{4}[0-9A-Z]$/,
  HCPCS: /^[A-Z][0-9]{4}$/,
  'MS-DRG': /^[0-9]{3}$/,
  NDC: /^([0-9]{4,5}-[0-9]{3,4}-[0-9]{1,2}|[0-9]{10,11})$/,
  RC: /^[0-9]{4}$/,
};

export const BillingLineExtractedSchema = z
  .object({
    description: z.string().min(1).max(300),
    billingCodeType: BillingCodeTypeSchema.nullable(),
    billingCode: z.string().max(20).nullable(),
    modifier: z.string().max(8).nullable(),
    billingClass: BillingClassSchema.nullable(),
    placeOfService: z.string().regex(/^[0-9]{2}$/).nullable(),
    grossBilledCents: z.number().int().nonnegative(),
    patientBalanceDueCents: z.number().int().nonnegative().nullable(),
    allowedCents: z.number().int().nonnegative().nullable(),
    patientOwesCents: z.number().int().nonnegative().nullable(),
    serviceDate: z.string().nullable(),
  })
  .superRefine((line, ctx) => {
    if (line.billingCode && line.billingCodeType) {
      if (!CODE_REGEX_BY_TYPE[line.billingCodeType].test(line.billingCode)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['billingCode'],
          message: `Invalid ${line.billingCodeType} billingCode format`,
        });
      }
    }
  });

export const BillingExtractionSchema = z.object({
  docKind: z.enum(['bill', 'eob']),
  facilityName: z.string().min(1).max(200),
  facilityNpi: z.string().regex(/^[0-9]{10}$/).nullable(),
  facilityZip3: z.string().regex(/^[0-9]{3}$/).nullable(),
  payerName: z.string().max(200).nullable(),
  planLabel: z.string().max(200).nullable(),
  serviceDate: z.string().nullable(),
  lines: z.array(BillingLineExtractedSchema).max(100),
});
```

---

## 4. `ReconciliationResultV2` (`packages/shared-reconcile`)

Separates **Track A (Bill Patient Balance Due vs. EOB Patient Owes)** from **Track B (EOB Allowed / Self-Pay Gross vs. Published MRFs)**.

```ts
export type CandidateMatchStatus =
  | 'MATCHED'
  | 'PARTIAL_HOSPITAL_ONLY'
  | 'NOT_PUBLISHED_FOR_NPI'
  | 'AMBIGUOUS_MATCH'
  | 'INSUFFICIENT_CONTEXT'
  | 'UNSUPPORTED_RATE_FORM';

export interface TrackAMismatch {
  lineKey: string;
  billLineId: string | null;
  eobLineId: string | null;
  description: string;
  billBalanceDueCents: number;
  eobPatientOwesCents: number;
  differenceCents: number; // billBalanceDueCents - eobPatientOwesCents
  reason: string;
}

export interface TrackBMrfComparison {
  billingCode: string;
  billingClass: 'professional' | 'institutional' | null;
  matchStatus: CandidateMatchStatus;
  referenceBasis: 'EOB_ALLOWED' | 'SELF_PAY_GROSS';
  referenceAmountCents: number;
  payerTicRateCents: number | null;
  hospitalNegotiatedCents: number | null;
  hospitalCashPriceCents: number | null;
  hospitalMedianAllowedCents: number | null;
  hospitalP10AllowedCents: number | null;
  hospitalP90AllowedCents: number | null;
  deltaVsPayerTicCents: number | null;
  deltaVsHospitalMedianCents: number | null;
  merkleVerified: boolean;
  manifestSignatureVerified: boolean;
  payerLeafSha256: string | null;
  hospitalLeafSha256: string | null;
}

export interface ReconciliationResultV2 {
  version: '2.0.0';
  idempotencyKey: string;
  trackA: {
    totalBillBalanceDueCents: number;
    totalEobPatientOwesCents: number;
    totalDifferenceCents: number;
    mismatches: TrackAMismatch[]; // sum(differenceCents) === totalDifferenceCents
  };
  trackB: TrackBMrfComparison[];
  innocentExplanations: InnocentExplanationCheck[];
  disputeScript: string; // Tier 1 statutory citations + Track A/B figures only
}
```

---

## 5. `health-policy-watch.json` (Congressional & CMS Policy Feed)

Published monthly at `/policy/{YYYY-MM}/health-policy-watch.json` and anchored by SHA-256 in `cycle_manifest.json`.

```json
{
  "cycleId": "2026-11",
  "items": [
    {
      "itemId": "cfr-45-180-50",
      "source": "FEDERAL_REGISTER_CMS",
      "tier": "ENACTED_OR_FINAL_RULE",
      "stage": "Enacted",
      "title": "Hospital Price Transparency Executive Attestation (45 CFR § 180.50)",
      "effectiveDate": "2026-04-01",
      "affectedDrugs": [],
      "affectedCodes": [],
      "affectedPos": ["21", "22", "23"],
      "sourceUrl": "https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-E/part-180",
      "summaries": {
        "child": "Hospitals must have a top leader sign off that their posted price lists are complete.",
        "plain": "Hospitals must publish machine-readable prices with an executive attestation confirming completeness.",
        "detailed": "Under 45 CFR § 180.50, hospital machine-readable files must include an encoded senior official attestation of completeness and accuracy."
      }
    },
    {
      "itemId": "hr-2026-inhaler-cap-draft",
      "source": "CONGRESS_GOV",
      "tier": "PENDING_BILL_OR_PROPOSED",
      "stage": "Committee",
      "title": "Outpatient Inhaler Out-of-Pocket Cap Proposal",
      "effectiveDate": null,
      "affectedDrugs": ["albuterol", "tiotropium", "budesonide"],
      "affectedCodes": ["J7613"],
      "affectedPos": ["11", "22"],
      "sourceUrl": "https://www.congress.gov/",
      "summaries": {
        "child": "Lawmakers are reviewing a plan that could lower inhaler costs later, but it is not a rule yet.",
        "plain": "Pending bill in committee proposing a monthly out-of-pocket cap on respiratory inhalers; not yet enacted law.",
        "detailed": "Proposed federal legislation under committee review targeting beneficiary cost-sharing ceilings for maintenance and rescue bronchodilators."
      }
    }
  ]
}
```
