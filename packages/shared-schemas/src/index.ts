import { z } from 'zod';

export const SCHEMAS_VERSION = '1.0.0';

export const DocTypeSchema = z.enum(['discharge', 'medication_list', 'visit_notes', 'eob', 'bill']);
export type DocType = z.infer<typeof DocTypeSchema>;

export const ReadingLevelSchema = z.enum(['child', 'plain', 'detailed']);
export type ReadingLevel = z.infer<typeof ReadingLevelSchema>;

export const MedicationItemSchema = z.object({
  name: z.string().min(1).max(200),
  asWrittenSchedule: z.string().min(1).max(300)
});

export const AppointmentItemSchema = z.object({
  provider: z.string().min(1).max(200),
  date: z.string().min(1).max(100),
  purpose: z.string().min(1).max(300)
});

export const ObligationItemSchema = z.object({
  description: z.string().min(1).max(300),
  dueDate: z.string().nullable(),
  amount: z.string().nullable()
});

export const DocumentSummaryOutputSchema = z.object({
  title: z.string().min(1).max(200),
  docType: DocTypeSchema,
  summary: z.string().min(1).max(4000),
  medications: z.array(MedicationItemSchema).max(50),
  appointments: z.array(AppointmentItemSchema).max(30),
  obligations: z.array(ObligationItemSchema).max(50),
  questionsToAsk: z.array(z.string().min(1).max(300)).max(10),
  warningSigns: z.array(z.string().min(1).max(300)).max(20)
});
export type DocumentSummaryOutput = z.infer<typeof DocumentSummaryOutputSchema>;

export const BillLineItemSchema = z.object({
  description: z.string().min(1).max(300),
  billingCode: z.string().regex(/^([0-9]{5}|[A-Z][0-9]{4})$/).nullable(),
  amountCents: z.number().int().nonnegative(),
  serviceDate: z.string().nullable()
});

export const EobLineItemSchema = z.object({
  description: z.string().min(1).max(300),
  billingCode: z.string().regex(/^([0-9]{5}|[A-Z][0-9]{4})$/).nullable(),
  billedCents: z.number().int().nonnegative(),
  allowedCents: z.number().int().nonnegative(),
  patientOwesCents: z.number().int().nonnegative()
});

export const BANNED_MEDICAL_OUTPUT_PATTERNS: RegExp[] = [
  /\byou (?:have|probably have|likely have|are diagnosed with)\b/i,
  /\btake (?:\d+|half|double|twice) (?:more|extra|instead)\b/i,
  /\badjust your dose\b/i,
  /\bstop taking\b/i,
  /\bgo to the er immediately\b/i,
  /\byou do not need (?:to see a doctor|medical care)\b/i
];

export function containsBannedMedicalOutput(text: string): string | null {
  for (const re of BANNED_MEDICAL_OUTPUT_PATTERNS) {
    const m = text.match(re);
    if (m) return m[0];
  }
  return null;
}

export function validateExtractionJson(rawJson: string):
  | { ok: true; data: DocumentSummaryOutput }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    const res = DocumentSummaryOutputSchema.safeParse(parsed);
    if (!res.success) {
      return { ok: false, error: res.error.issues.map((i) => i.message).join('; ') };
    }
    const banned = containsBannedMedicalOutput(res.data.summary);
    if (banned) {
      return { ok: false, error: `Safety boundary triggered on generated summary: "${banned}"` };
    }
    return { ok: true, data: res.data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Invalid JSON' };
  }
}

export const DOCUMENT_SUMMARY_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  required: [
    'title',
    'docType',
    'summary',
    'medications',
    'appointments',
    'obligations',
    'questionsToAsk',
    'warningSigns'
  ],
  properties: {
    title: { type: 'string' },
    docType: { type: 'string', enum: ['discharge', 'medication_list', 'visit_notes', 'eob', 'bill'] },
    summary: { type: 'string' },
    medications: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name', 'asWrittenSchedule'],
        properties: {
          name: { type: 'string' },
          asWrittenSchedule: { type: 'string' }
        }
      }
    },
    appointments: {
      type: 'array',
      items: {
        type: 'object',
        required: ['provider', 'date', 'purpose'],
        properties: {
          provider: { type: 'string' },
          date: { type: 'string' },
          purpose: { type: 'string' }
        }
      }
    },
    obligations: {
      type: 'array',
      items: {
        type: 'object',
        required: ['description', 'dueDate', 'amount'],
        properties: {
          description: { type: 'string' },
          dueDate: { type: 'string', nullable: true },
          amount: { type: 'string', nullable: true }
        }
      }
    },
    questionsToAsk: { type: 'array', items: { type: 'string' } },
    warningSigns: { type: 'array', items: { type: 'string' } }
  }
};
