export const RECONCILE_VERSION = '1.0.0';

export interface BillLine {
  id: string;
  description: string;
  billingCode: string | null;
  modifier: string | null;
  placeOfService: string | null;
  amountCents: number;
  serviceDate: string | null;
}

export interface EobLine {
  id: string;
  description: string;
  billingCode: string | null;
  modifier: string | null;
  placeOfService: string | null;
  billedCents: number;
  allowedCents: number;
  patientOwesCents: number;
  serviceDate: string | null;
}

export type CheckStatus = 'CLEAR' | 'FLAGGED' | 'VERIFY';

export interface InnocentExplanationCheck {
  code:
    | 'MODIFIER_VARIANCE'
    | 'BUNDLING_PACKAGING'
    | 'PLACE_OF_SERVICE'
    | 'NETWORK_PLAN_TIER'
    | 'EFFECTIVE_DATE_DRIFT';
  status: CheckStatus;
  explanation: string;
}

export interface MismatchItem {
  billLineId: string;
  eobLineId: string | null;
  billDescription: string;
  eobDescription: string | null;
  billAmountCents: number;
  eobPatientOwesCents: number;
  differenceCents: number;
  reason: string;
}

export interface ReconciliationResult {
  idempotencyKey: string;
  totalBilledCents: number;
  totalEobPatientOwesCents: number;
  totalDifferenceCents: number;
  mismatches: MismatchItem[];
  innocentExplanations: InnocentExplanationCheck[];
  disputeScript: string;
}

export function formatCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.round(cents));
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}$${dollars.toLocaleString('en-US')}.${String(rem).padStart(2, '0')}`;
}

export function isValidNpiLuhn(npi: string): boolean {
  if (!/^[0-9]{10}$/.test(npi)) return false;
  const prefixed = `80840${npi}`;
  let sum = 0;
  let alt = false;
  for (let i = prefixed.length - 1; i >= 0; i--) {
    let digit = Number(prefixed[i]);
    if (alt) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function isValidCptOrHcpcs(code: string): boolean {
  return /^([0-9]{4}[0-9A-Z]|[A-Z][0-9]{4})$/.test(code.trim().toUpperCase());
}

function normalizeDesc(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim();
}

export function evaluateInnocentExplanations(
  billLines: BillLine[],
  eobLines: EobLine[]
): InnocentExplanationCheck[] {
  const modifierDiff = billLines.some((b) =>
    eobLines.some((e) => b.billingCode && b.billingCode === e.billingCode && b.modifier !== e.modifier)
  );
  const posDiff = billLines.some((b) =>
    eobLines.some(
      (e) =>
        b.billingCode &&
        b.billingCode === e.billingCode &&
        b.placeOfService &&
        e.placeOfService &&
        b.placeOfService !== e.placeOfService
    )
  );
  const dateDiff = billLines.some((b) =>
    eobLines.some((e) => b.serviceDate && e.serviceDate && b.serviceDate !== e.serviceDate)
  );

  return [
    {
      code: 'MODIFIER_VARIANCE',
      status: modifierDiff ? 'FLAGGED' : 'VERIFY',
      explanation: modifierDiff
        ? 'Billing modifier differs between the bill and EOB; modifier rules can change allowed amounts.'
        : 'Confirm whether CPT modifiers (e.g., -25, -59) match between the provider bill and EOB.'
    },
    {
      code: 'BUNDLING_PACKAGING',
      status: billLines.length !== eobLines.length ? 'FLAGGED' : 'CLEAR',
      explanation:
        billLines.length !== eobLines.length
          ? 'Line-item counts differ; one or more services may have been bundled into a primary procedure on the EOB.'
          : 'Line-item counts match between bill and EOB.'
    },
    {
      code: 'PLACE_OF_SERVICE',
      status: posDiff ? 'FLAGGED' : 'VERIFY',
      explanation: posDiff
        ? 'Place of Service code differs between documents (e.g., hospital outpatient vs. office).'
        : 'Verify Place of Service (facility vs. non-facility) matches your visit setting.'
    },
    {
      code: 'NETWORK_PLAN_TIER',
      status: 'VERIFY',
      explanation: 'Confirm whether the provider was processed under your plan’s in-network tier.'
    },
    {
      code: 'EFFECTIVE_DATE_DRIFT',
      status: dateDiff ? 'FLAGGED' : 'CLEAR',
      explanation: dateDiff
        ? 'Service dates differ across documents; verify the claim period and plan effective date.'
        : 'Service dates align across the compared lines.'
    }
  ];
}

export function reconcileEobAndBill(
  eobDocId: string,
  billDocId: string,
  billLines: BillLine[],
  eobLines: EobLine[]
): ReconciliationResult {
  const idempotencyKey = `${eobDocId}::${billDocId}`;
  const mismatches: MismatchItem[] = [];
  const usedEob = new Set<string>();

  for (const bill of billLines) {
    let match = eobLines.find(
      (e) => !usedEob.has(e.id) && bill.billingCode && e.billingCode === bill.billingCode
    );
    if (!match) {
      const bNorm = normalizeDesc(bill.description);
      match = eobLines.find((e) => {
        if (usedEob.has(e.id)) return false;
        const eNorm = normalizeDesc(e.description);
        return eNorm.includes(bNorm) || bNorm.includes(eNorm) || (bNorm.includes('lab') && eNorm.includes('lab'));
      });
    }

    if (match) {
      usedEob.add(match.id);
      const diff = bill.amountCents - match.patientOwesCents;
      if (diff !== 0) {
        mismatches.push({
          billLineId: bill.id,
          eobLineId: match.id,
          billDescription: bill.description,
          eobDescription: match.description,
          billAmountCents: bill.amountCents,
          eobPatientOwesCents: match.patientOwesCents,
          differenceCents: diff,
          reason:
            diff > 0
              ? `Provider bill (${formatCents(bill.amountCents)}) exceeds EOB patient responsibility (${formatCents(match.patientOwesCents)}) by ${formatCents(diff)}.`
              : `Provider bill (${formatCents(bill.amountCents)}) is lower than EOB patient responsibility (${formatCents(match.patientOwesCents)}) by ${formatCents(Math.abs(diff))}.`
        });
      }
    } else if (bill.amountCents > 0) {
      mismatches.push({
        billLineId: bill.id,
        eobLineId: null,
        billDescription: bill.description,
        eobDescription: null,
        billAmountCents: bill.amountCents,
        eobPatientOwesCents: 0,
        differenceCents: bill.amountCents,
        reason: `Billed line "${bill.description}" (${formatCents(bill.amountCents)}) has no matching line on the EOB.`
      });
    }
  }

  const totalBilledCents = billLines.reduce((acc, l) => acc + l.amountCents, 0);
  const totalEobPatientOwesCents = eobLines.reduce((acc, l) => acc + l.patientOwesCents, 0);
  const totalDifferenceCents = totalBilledCents - totalEobPatientOwesCents;
  const innocentExplanations = evaluateInnocentExplanations(billLines, eobLines);

  const scriptLines = [
    'Factual Billing Inquiry Script (CareCircle — organize and explain only, not legal advice):',
    `1. Reference: Comparing Provider Bill (${billDocId}) totaling ${formatCents(totalBilledCents)} against Explanation of Benefits (${eobDocId}) showing patient responsibility of ${formatCents(totalEobPatientOwesCents)}.`,
    `2. Net Difference Observed: ${formatCents(totalDifferenceCents)}.`,
    ...mismatches.map(
      (m, idx) =>
        `3.${idx + 1} Line Discrepancy: "${m.billDescription}" billed at ${formatCents(m.billAmountCents)} vs. EOB patient responsibility ${formatCents(m.eobPatientOwesCents)} (difference: ${formatCents(m.differenceCents)}).`
    ),
    '4. Questions for the Billing Office:',
    '   - Please confirm whether the EOB adjustment/allowed amount has been posted to this account.',
    '   - Please provide an itemized statement showing CPT/HCPCS codes, modifiers, and Place of Service if any line differs.'
  ];

  return {
    idempotencyKey,
    totalBilledCents,
    totalEobPatientOwesCents,
    totalDifferenceCents,
    mismatches,
    innocentExplanations,
    disputeScript: scriptLines.join('\n')
  };
}
