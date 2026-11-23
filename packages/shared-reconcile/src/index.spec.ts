import { describe, it, expect } from 'vitest';
import {
  formatCents,
  isValidCptOrHcpcs,
  isValidNpiLuhn,
  reconcileEobAndBill
} from './index';

describe('shared-reconcile deterministic engine (M2.1)', () => {
  it('flags the $340 laboratory mismatch deterministically', () => {
    const res = reconcileEobAndBill(
      'eob-1',
      'bill-1',
      [
        {
          id: 'b1',
          description: 'Office visit',
          billingCode: '99214',
          modifier: null,
          placeOfService: '11',
          amountCents: 4500,
          serviceDate: '2026-11-01'
        },
        {
          id: 'b2',
          description: 'Laboratory services',
          billingCode: '80053',
          modifier: null,
          placeOfService: '11',
          amountCents: 34000,
          serviceDate: '2026-11-01'
        }
      ],
      [
        {
          id: 'e1',
          description: 'Office visit',
          billingCode: '99214',
          modifier: null,
          placeOfService: '11',
          billedCents: 22000,
          allowedCents: 14500,
          patientOwesCents: 4500,
          serviceDate: '2026-11-01'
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
          serviceDate: '2026-11-01'
        }
      ]
    );

    expect(res.totalDifferenceCents).toBe(34000);
    expect(formatCents(res.totalDifferenceCents)).toBe('$340.00');
    expect(res.mismatches).toHaveLength(1);
    expect(res.mismatches[0]?.differenceCents).toBe(34000);
    expect(res.innocentExplanations).toHaveLength(5);
    expect(res.disputeScript).toContain('$340.00');
  });

  it('validates NPI Luhn (80840 prefix) and CPT/HCPCS codes', () => {
    expect(isValidNpiLuhn('1234567893')).toBe(true);
    expect(isValidNpiLuhn('1234567890')).toBe(false);
    expect(isValidCptOrHcpcs('99214')).toBe(true);
    expect(isValidCptOrHcpcs('J1234')).toBe(true);
    expect(isValidCptOrHcpcs('BAD')).toBe(false);
  });
});
