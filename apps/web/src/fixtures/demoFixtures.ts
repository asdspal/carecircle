import type { CareRecord } from '../store/localStore';

export const BUNDLED_DEMO_RECORDS: CareRecord[] = [
  {
    id: 'demo-discharge-01',
    circleId: null,
    docType: 'discharge',
    title: 'Valley General Hospital — Discharge Summary (Synthetic Demo)',
    rawText:
      'Discharge Date: 2026-11-10. Diagnoses: Community-acquired pneumonia, resolving; Essential hypertension, stable. Medications: Amoxicillin-clavulanate 875-125 mg twice daily for 5 days; Lisinopril 10 mg once daily in the morning.',
    summary:
      'Alex Rivera was discharged on Nov 10, 2026 after pneumonia treatment. Continue the antibiotic for 5 more days and keep taking blood-pressure medicine every morning. See Dr. Chen on Nov 17 at 10:30 AM and schedule a follow-up chest X-ray within 6 weeks.',
    readingLevel: 'plain',
    medications: [
      {
        name: 'Amoxicillin-clavulanate 875-125 mg',
        asWrittenSchedule: 'Take one tablet by mouth twice daily for 5 more days'
      },
      {
        name: 'Lisinopril 10 mg',
        asWrittenSchedule: 'Continue taking one tablet by mouth once daily in the morning'
      }
    ],
    appointments: [
      {
        provider: 'Dr. Chen (Primary Care)',
        date: '2026-11-17 10:30 AM',
        purpose: 'Post-hospitalization follow-up; bring discharge sheet and medication list'
      },
      {
        provider: 'Radiology',
        date: 'Within 6 weeks',
        purpose: 'Repeat chest X-ray'
      }
    ],
    obligations: [
      {
        description: 'Confirm repeat chest X-ray referral with primary care office',
        dueDate: '2026-11-24',
        amount: null
      }
    ],
    questionsToAsk: [
      'Should Alex finish the full 5-day antibiotic course even if cough improves sooner?',
      'Which clinic should perform the 6-week follow-up chest X-ray?'
    ],
    warningSigns: [
      'Fever above 100.4 F returns, shortness of breath worsens, or chest pain develops.'
    ],
    inferenceSource: 'ON_DEVICE',
    cloudConsentLogId: null,
    syncState: 'local',
    createdAt: '2026-11-10T16:00:00.000Z',
    updatedAt: '2026-11-10T16:00:00.000Z'
  },
  {
    id: 'demo-bill-01',
    circleId: null,
    docType: 'bill',
    title: 'Valley Medical Group — Statement ($385.00 Billed) (Synthetic Demo)',
    rawText:
      'CPT 99214 Office visit: $45.00. CPT 80053 Laboratory services: $340.00. Total patient balance due: $385.00 by 2026-12-05.',
    summary:
      'Provider statement lists $45.00 for an office visit and $340.00 for laboratory services ($385.00 total due Dec 5, 2026). Compare against the matching EOB before paying.',
    readingLevel: 'plain',
    medications: [],
    appointments: [],
    obligations: [
      {
        description: 'Verify $340.00 lab charge against EOB before paying statement',
        dueDate: '2026-12-05',
        amount: '$385.00'
      }
    ],
    questionsToAsk: [
      'Why does the statement show $340.00 for CPT 80053 when the EOB lists $0.00 patient responsibility?'
    ],
    warningSigns: [],
    inferenceSource: 'ON_DEVICE',
    cloudConsentLogId: null,
    syncState: 'local',
    createdAt: '2026-11-12T10:00:00.000Z',
    updatedAt: '2026-11-12T10:00:00.000Z'
  }
];
