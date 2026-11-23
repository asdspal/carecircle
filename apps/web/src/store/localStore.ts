import { openDB, deleteDB, type DBSchema, type IDBPDatabase } from 'idb';

export type DocType = 'discharge' | 'medication_list' | 'visit_notes' | 'eob' | 'bill';
export type InferenceSourceLabel = 'ON_DEVICE' | 'IN_CLOUD' | 'MANUAL';
export type ReadingLevel = 'child' | 'plain' | 'detailed';
export type SyncState = 'local' | 'pending_sync' | 'synced' | 'sync_error';

export interface MedicationItem {
  name: string;
  asWrittenSchedule: string;
}

export interface AppointmentItem {
  provider: string;
  date: string;
  purpose: string;
}

export interface ObligationItem {
  description: string;
  dueDate: string | null;
  amount: string | null;
}

export interface CareRecord {
  id: string;
  circleId: string | null;
  docType: DocType;
  title: string;
  rawText: string;
  summary: string;
  readingLevel: ReadingLevel;
  medications: MedicationItem[];
  appointments: AppointmentItem[];
  obligations: ObligationItem[];
  questionsToAsk: string[];
  warningSigns: string[];
  inferenceSource: InferenceSourceLabel;
  cloudConsentLogId: string | null;
  syncState: SyncState;
  createdAt: string;
  updatedAt: string;
}

export interface InferenceLogEntry {
  id: string;
  recordId: string;
  mode: 'ONLY_ON_DEVICE' | 'ONLY_IN_CLOUD' | 'MANUAL';
  inferenceSource: InferenceSourceLabel;
  modelId: string;
  consentConfirmedAt: string | null;
  consentTextSent: string | null;
  durationMs: number;
  createdAt: string;
}

export interface SearchIndexEntry {
  token: string;
  recordIds: string[];
}

interface CareCircleDB extends DBSchema {
  records: {
    key: string;
    value: CareRecord;
    indexes: { 'by-updated': string; 'by-docType': DocType };
  };
  inference_log: {
    key: string;
    value: InferenceLogEntry;
    indexes: { 'by-record': string };
  };
  search_index: {
    key: string;
    value: SearchIndexEntry;
  };
}

const DB_VERSION = 1;

function getDbName(): string {
  return import.meta.env.VITE_LOCAL_STORE_NAME || 'carecircle-local';
}

let dbPromise: Promise<IDBPDatabase<CareCircleDB>> | null = null;

export function getLocalDb(): Promise<IDBPDatabase<CareCircleDB>> {
  if (!dbPromise) {
    dbPromise = openDB<CareCircleDB>(getDbName(), DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('records')) {
          const recStore = db.createObjectStore('records', { keyPath: 'id' });
          recStore.createIndex('by-updated', 'updatedAt');
          recStore.createIndex('by-docType', 'docType');
        }
        if (!db.objectStoreNames.contains('inference_log')) {
          const logStore = db.createObjectStore('inference_log', { keyPath: 'id' });
          logStore.createIndex('by-record', 'recordId');
        }
        if (!db.objectStoreNames.contains('search_index')) {
          db.createObjectStore('search_index', { keyPath: 'token' });
        }
      }
    });
  }
  return dbPromise;
}

export function tokenizeText(text: string): string[] {
  const matches = text.toLowerCase().match(/[a-z0-9]{2,}/g);
  return matches ? Array.from(new Set(matches)) : [];
}

export async function putLocalRecord(record: CareRecord): Promise<void> {
  const db = await getLocalDb();
  const tx = db.transaction(['records', 'search_index'], 'readwrite');
  await tx.objectStore('records').put(record);

  const tokens = tokenizeText(
    [
      record.title,
      record.summary,
      ...record.medications.map((m) => `${m.name} ${m.asWrittenSchedule}`),
      ...record.obligations.map((o) => o.description)
    ].join(' ')
  );
  const idxStore = tx.objectStore('search_index');
  for (const token of tokens) {
    const existing = await idxStore.get(token);
    if (existing) {
      if (!existing.recordIds.includes(record.id)) {
        existing.recordIds.push(record.id);
        await idxStore.put(existing);
      }
    } else {
      await idxStore.put({ token, recordIds: [record.id] });
    }
  }
  await tx.done;
}

export async function getLocalRecord(id: string): Promise<CareRecord | undefined> {
  const db = await getLocalDb();
  return db.get('records', id);
}

export async function listLocalRecords(): Promise<CareRecord[]> {
  const db = await getLocalDb();
  const all = await db.getAllFromIndex('records', 'by-updated');
  return all.reverse();
}

export async function appendInferenceLog(entry: InferenceLogEntry): Promise<void> {
  const db = await getLocalDb();
  await db.put('inference_log', entry);
}

export async function getInferenceLogsForRecord(recordId: string): Promise<InferenceLogEntry[]> {
  const db = await getLocalDb();
  return db.getAllFromIndex('inference_log', 'by-record', recordId);
}

export async function searchLocalRecords(query: string): Promise<CareRecord[]> {
  const tokens = tokenizeText(query);
  if (tokens.length === 0) return listLocalRecords();
  const db = await getLocalDb();
  const counts = new Map<string, number>();
  for (const token of tokens) {
    const entry = await db.get('search_index', token);
    if (!entry) continue;
    for (const id of entry.recordIds) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  const rankedIds = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
  const results: CareRecord[] = [];
  for (const id of rankedIds) {
    const rec = await db.get('records', id);
    if (rec) results.push(rec);
  }
  return results;
}

export async function purgeLocalStore(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
  await deleteDB(getDbName());
}
