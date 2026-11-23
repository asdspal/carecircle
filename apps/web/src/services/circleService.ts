import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
  type Unsubscribe
} from 'firebase/firestore';
import { getFirebaseDb } from './firebase';
import { err, makeError, ok, type ServiceResult } from './errors';
import { getCurrentSession } from './authService';
import { putLocalRecord, type CareRecord } from '../store/localStore';

export interface CircleInfo {
  circleId: string;
  name: string;
  ownerUid: string;
  syncConsentGranted: boolean;
}

const SYNC_CONSENT_KEY = 'carecircle_sync_consent_circles';

function getConsentedCircles(): Set<string> {
  try {
    const raw = localStorage.getItem(SYNC_CONSENT_KEY);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch {
    return new Set();
  }
}

export function isCircleSyncConsented(circleId: string): boolean {
  return getConsentedCircles().has(circleId);
}

export function setCircleSyncConsent(circleId: string, granted: boolean): void {
  const set = getConsentedCircles();
  if (granted) {
    set.add(circleId);
  } else {
    set.delete(circleId);
  }
  localStorage.setItem(SYNC_CONSENT_KEY, JSON.stringify(Array.from(set)));
}

export async function createCircle(name: string): Promise<ServiceResult<CircleInfo>> {
  const session = getCurrentSession();
  if (!session || session.isAnonymous) {
    return err(makeError('AUTH_REQUIRED', 'Sign in with Google or email link to create a circle.', false));
  }
  const circleId = crypto.randomUUID();
  const db = getFirebaseDb();
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'circles', circleId), {
      name,
      ownerUid: session.uid,
      createdAt: new Date().toISOString()
    });
    batch.set(doc(db, 'circles', circleId, 'members', session.uid), {
      role: 'owner',
      joinedAt: new Date().toISOString()
    });
    await batch.commit();
    return ok({
      circleId,
      name,
      ownerUid: session.uid,
      syncConsentGranted: isCircleSyncConsented(circleId)
    });
  } catch (e) {
    return err(
      makeError('PERMISSION_DENIED', e instanceof Error ? e.message : 'Failed to create circle', true)
    );
  }
}

export async function createInvite(
  circleId: string,
  invitedEmail: string,
  role: 'contributor' | 'viewer'
): Promise<ServiceResult<{ inviteId: string }>> {
  const session = getCurrentSession();
  if (!session) {
    return err(makeError('AUTH_REQUIRED', 'Sign in to invite family members.', false));
  }
  const inviteId = crypto.randomUUID();
  try {
    await setDoc(doc(getFirebaseDb(), 'circles', circleId, 'invites', inviteId), {
      invitedEmail: invitedEmail.trim().toLowerCase(),
      role,
      status: 'pending',
      createdBy: session.uid,
      createdAt: new Date().toISOString()
    });
    return ok({ inviteId });
  } catch (e) {
    return err(
      makeError('PERMISSION_DENIED', e instanceof Error ? e.message : 'Failed to create invite', false)
    );
  }
}

export async function acceptInvite(
  circleId: string,
  inviteId: string,
  role: 'contributor' | 'viewer'
): Promise<ServiceResult<{ accepted: true }>> {
  const session = getCurrentSession();
  if (!session || !session.email) {
    return err(makeError('AUTH_REQUIRED', 'Verified email sign-in is required to accept an invite.', false));
  }
  const db = getFirebaseDb();
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'circles', circleId, 'members', session.uid), {
      role,
      email: session.email.toLowerCase(),
      joinedAt: new Date().toISOString()
    });
    batch.update(doc(db, 'circles', circleId, 'invites', inviteId), {
      status: 'accepted',
      acceptedBy: session.uid,
      acceptedAt: new Date().toISOString()
    });
    await batch.commit();
    return ok({ accepted: true });
  } catch (e) {
    return err(
      makeError('PERMISSION_DENIED', e instanceof Error ? e.message : 'Invite acceptance denied', false)
    );
  }
}

/**
 * Syncs ONLY derived record fields (never raw images/text if omitted, and NEVER before sync consent).
 */
export async function syncRecordToCircle(record: CareRecord): Promise<ServiceResult<{ synced: true }>> {
  if (!record.circleId) {
    return err(makeError('CONSENT_REQUIRED', 'Record is not attached to a circle.', false));
  }
  if (!isCircleSyncConsented(record.circleId)) {
    return err(
      makeError(
        'CONSENT_REQUIRED',
        'Circle sync consent is OFF. Toggle sync consent on /circle before uploading derived records.',
        false
      )
    );
  }
  const session = getCurrentSession();
  if (!session) {
    return err(makeError('AUTH_REQUIRED', 'Sign in before syncing records.', false));
  }
  try {
    const derivedPayload = {
      id: record.id,
      circleId: record.circleId,
      docType: record.docType,
      title: record.title,
      summary: record.summary,
      readingLevel: record.readingLevel,
      medications: record.medications,
      appointments: record.appointments,
      obligations: record.obligations,
      questionsToAsk: record.questionsToAsk,
      warningSigns: record.warningSigns,
      inferenceSource: record.inferenceSource,
      cloudConsentLogId: record.cloudConsentLogId,
      createdAt: record.createdAt,
      updatedAt: new Date().toISOString()
    };
    await setDoc(doc(getFirebaseDb(), 'circles', record.circleId, 'records', record.id), derivedPayload);
    await putLocalRecord({ ...record, syncState: 'synced' });
    return ok({ synced: true });
  } catch (e) {
    return err(
      makeError('PERMISSION_DENIED', e instanceof Error ? e.message : 'Firestore sync failed', true)
    );
  }
}

export function listenToCircleRecords(
  circleId: string,
  onRecords: (records: CareRecord[]) => void,
  onError: (msg: string) => void
): Unsubscribe {
  const col = collection(getFirebaseDb(), 'circles', circleId, 'records');
  return onSnapshot(
    col,
    (snap) => {
      const list: CareRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as Partial<CareRecord>;
        if (data.id && data.title) {
          list.push({
            id: data.id,
            circleId,
            docType: data.docType ?? 'discharge',
            title: data.title,
            rawText: '',
            summary: data.summary ?? '',
            readingLevel: data.readingLevel ?? 'plain',
            medications: data.medications ?? [],
            appointments: data.appointments ?? [],
            obligations: data.obligations ?? [],
            questionsToAsk: data.questionsToAsk ?? [],
            warningSigns: data.warningSigns ?? [],
            inferenceSource: data.inferenceSource ?? 'ON_DEVICE',
            cloudConsentLogId: data.cloudConsentLogId ?? null,
            syncState: 'synced',
            createdAt: data.createdAt ?? new Date().toISOString(),
            updatedAt: data.updatedAt ?? new Date().toISOString()
          });
        }
      });
      onRecords(list);
    },
    (error) => onError(error.message)
  );
}
