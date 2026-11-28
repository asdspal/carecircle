# Stage 2 Data Contracts & Schemas — CareCircle Countersign

> **Phase:** Stage 2 (Post-Hackathon). Does not modify locked Stage 1 schemas (`DocumentSummaryOutputSchema`).

---

## 1. `cycle_manifest.json` (Monthly MRF & Policy Index Manifest)

Published once per monthly CMS cycle at `/mrf/{YYYY-MM}/cycle_manifest.json`.

```json
{
  "cycleId": "2026-11",
  "publishedAt": "2026-11-01T00:00:00Z",
  "schemaVersion": "2.0.0",
  "policyFeed": {
    "path": "/policy/2026-11/health-policy-watch.json",
    "sha256": "<64-hex>"
  },
  "tiles": [
    {
      "tileId": "npi-1234567893/core-visits-labs",
      "partitionType": "NPI",
      "facilityNpi": "1234567893",
      "zip3": "972",
      "category": "core-visits-labs",
      "path": "/mrf/2026-11/npi-1234567893/core-visits-labs.json",
      "merkleRootSha256": "<64-hex>",
      "recordCount": 42,
      "byteSize": 18420
    }
  ]
}
```

---

## 2. `mrf_tile.json` (NPI / ZIP3 × Clinical-Category Tile)

Published at `/mrf/{YYYY-MM}/{partition}/{category}.json` (`~15–40 KB` per tile).

```json
{
  "cycleId": "2026-11",
  "tileId": "npi-1234567893/core-visits-labs",
  "merkleRootSha256": "<64-hex>",
  "attestation": {
    "regulation": "45 CFR § 180.50",
    "attesterName": "Dr. Jordan Ellis",
    "attesterTitle": "Chief Executive Officer, Riverbend Medical Center",
    "statement": "To the best of my knowledge and belief, the hospital standard charges are complete and accurate.",
    "byteOffset": 128,
    "byteLength": 244,
    "sha256": "<64-hex>"
  },
  "rates": [
    {
      "id": "rate-99214-pos11-ppo",
      "sourceType": "PAYER_TIC",
      "npi": "1234567893",
      "providerGroupId": "pg-441",
      "billingCode": "99214",
      "billingCodeType": "CPT",
      "billingClass": "professional",
      "placeOfService": "11",
      "planLabel": "Pacific Health PPO Gold",
      "rateType": "DOLLAR",
      "payerRateCents": 14500,
      "hospitalNegotiatedCents": 15200,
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
        "byteOffset": 4194304,
        "byteLength": 312,
        "rawJsonSlice": "{\"code\":\"99214\",\"pos\":\"11\",\"negotiated_dollar\":145.00,\"p50\":148.00}",
        "leafSha256": "<64-hex>",
        "merkleProof": ["<64-hex-sibling-1>", "<64-hex-sibling-2>"]
      }
    }
  ]
}
```

---

## 3. `BillingExtractionSchema` (`packages/shared-schemas`)

Dedicated schema for bill/EOB capture so `DocumentSummaryOutputSchema` stays untouched.

```ts
import { z } from 'zod';

export const BillingLineExtractedSchema = z.object({
  description: z.string().min(1).max(300),
  billingCode: z.string().regex(/^([0-9]{4}[0-9A-Z]|[A-Z][0-9]{4})$/).nullable(),
  modifier: z.string().max(8).nullable(),
  placeOfService: z.string().regex(/^[0-9]{2}$/).nullable(),
  billedCents: z.number().int().nonnegative(),
  allowedCents: z.number().int().nonnegative().nullable(),
  patientOwesCents: z.number().int().nonnegative().nullable(),
  serviceDate: z.string().nullable(),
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

Separates **Track A (Bill vs. EOB Patient Owes)** from **Track B (Allowed / Self-Pay vs. Published MRFs)**.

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
  billAmountCents: number;
  eobPatientOwesCents: number;
  differenceCents: number; // billAmountCents - eobPatientOwesCents
  reason: string;
}

export interface TrackBMrfComparison {
  billingCode: string;
  matchStatus: CandidateMatchStatus;
  referenceBasis: 'EOB_ALLOWED' | 'SELF_PAY_BILLED';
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
  provenanceLeafSha256: string | null;
}

export interface ReconciliationResultV2 {
  version: '2.0.0';
  idempotencyKey: string;
  trackA: {
    totalBilledCents: number;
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

Published monthly at `/policy/{YYYY-MM}/health-policy-watch.json`.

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
