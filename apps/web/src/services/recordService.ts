import { err, makeError, ok, type ServiceResult } from './errors';
import {
  getLocalRecord,
  listLocalRecords,
  putLocalRecord,
  searchLocalRecords,
  type CareRecord
} from '../store/localStore';

export type CreateRecordInput = Omit<CareRecord, 'id' | 'createdAt' | 'updatedAt'> & {
  id?: string;
};

export async function createRecord(input: CreateRecordInput): Promise<ServiceResult<CareRecord>> {
  try {
    const now = new Date().toISOString();
    const id =
      input.id ??
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `rec-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    const record: CareRecord = {
      ...input,
      id,
      createdAt: now,
      updatedAt: now
    };
    await putLocalRecord(record);
    return ok(record);
  } catch (e) {
    return err(
      makeError('STORAGE_FAILED', e instanceof Error ? e.message : 'Failed to store record', true)
    );
  }
}

export async function getRecord(id: string): Promise<ServiceResult<CareRecord>> {
  try {
    const rec = await getLocalRecord(id);
    if (!rec) {
      return err(makeError('NOT_FOUND', `Record ${id} not found`, false));
    }
    return ok(rec);
  } catch (e) {
    return err(
      makeError('STORAGE_FAILED', e instanceof Error ? e.message : 'Failed to read record', true)
    );
  }
}

export async function listRecords(): Promise<ServiceResult<CareRecord[]>> {
  try {
    return ok(await listLocalRecords());
  } catch (e) {
    return err(
      makeError('STORAGE_FAILED', e instanceof Error ? e.message : 'Failed to list records', true)
    );
  }
}

export async function searchRecords(query: string): Promise<ServiceResult<CareRecord[]>> {
  try {
    return ok(await searchLocalRecords(query));
  } catch (e) {
    return err(
      makeError('STORAGE_FAILED', e instanceof Error ? e.message : 'Search failed', true)
    );
  }
}
