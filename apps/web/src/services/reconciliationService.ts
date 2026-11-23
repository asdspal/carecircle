import {
  reconcileEobAndBill,
  type BillLine,
  type EobLine,
  type ReconciliationResult
} from '@carecircle/shared-reconcile';
import { ok, type ServiceResult } from './errors';

const reconciliationsCache = new Map<string, ReconciliationResult>();

export function runReconciliation(
  eobDocId: string,
  billDocId: string,
  billLines: BillLine[],
  eobLines: EobLine[]
): ServiceResult<ReconciliationResult> {
  const key = `${eobDocId}::${billDocId}`;
  const existing = reconciliationsCache.get(key);
  if (existing) {
    return ok(existing);
  }
  const result = reconcileEobAndBill(eobDocId, billDocId, billLines, eobLines);
  reconciliationsCache.set(key, result);
  return ok(result);
}

export function getSampleReconciliationFixture(): {
  eobDocId: string;
  billDocId: string;
  billLines: BillLine[];
  eobLines: EobLine[];
} {
  return {
    eobDocId: 'demo-eob-2026-11',
    billDocId: 'demo-bill-2026-11',
    billLines: [
      {
        id: 'b1',
        description: 'Office / outpatient visit, established patient',
        billingCode: '99214',
        modifier: null,
        placeOfService: '11',
        amountCents: 4500,
        serviceDate: '2026-11-10'
      },
      {
        id: 'b2',
        description: 'Laboratory services',
        billingCode: '80053',
        modifier: null,
        placeOfService: '11',
        amountCents: 34000,
        serviceDate: '2026-11-10'
      }
    ],
    eobLines: [
      {
        id: 'e1',
        description: 'Office / outpatient visit, established patient',
        billingCode: '99214',
        modifier: null,
        placeOfService: '11',
        billedCents: 22000,
        allowedCents: 14500,
        patientOwesCents: 4500,
        serviceDate: '2026-11-10'
      },
      {
        id: 'e2',
        description: 'Comprehensive metabolic panel and CBC (laboratory)',
        billingCode: '80053',
        modifier: null,
        placeOfService: '11',
        billedCents: 34000,
        allowedCents: 11000,
        patientOwesCents: 0,
        serviceDate: '2026-11-10'
      }
    ]
  };
}
