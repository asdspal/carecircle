import {
  GoogleAuthProvider,
  signInAnonymously,
  signInWithPopup,
  signOut,
  type User
} from 'firebase/auth';
import { clearIndexedDbPersistence, terminate } from 'firebase/firestore';
import { getFirebaseAuth, getFirebaseDb } from './firebase';
import { err, makeError, ok, type ServiceResult } from './errors';
import { purgeLocalStore } from '../store/localStore';

export interface SessionInfo {
  uid: string;
  email: string | null;
  isAnonymous: boolean;
  mode: 'demo_anonymous' | 'signed_in';
}

export function getCurrentSession(): SessionInfo | null {
  try {
    const user: User | null = getFirebaseAuth().currentUser;
    if (!user) return null;
    return {
      uid: user.uid,
      email: user.email,
      isAnonymous: user.isAnonymous,
      mode: user.isAnonymous ? 'demo_anonymous' : 'signed_in'
    };
  } catch {
    return null;
  }
}

export async function signInWithGoogle(): Promise<ServiceResult<SessionInfo>> {
  try {
    const auth = getFirebaseAuth();
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    return ok({
      uid: cred.user.uid,
      email: cred.user.email,
      isAnonymous: cred.user.isAnonymous,
      mode: 'signed_in'
    });
  } catch (e) {
    return err(
      makeError('AUTH_REQUIRED', e instanceof Error ? e.message : 'Google sign-in failed', true)
    );
  }
}

export async function signInDemoViewer(): Promise<ServiceResult<SessionInfo>> {
  try {
    const auth = getFirebaseAuth();
    const cred = await signInAnonymously(auth);
    return ok({
      uid: cred.user.uid,
      email: null,
      isAnonymous: true,
      mode: 'demo_anonymous'
    });
  } catch (e) {
    return err(
      makeError('AUTH_REQUIRED', e instanceof Error ? e.message : 'Anonymous demo sign-in failed', true)
    );
  }
}

/**
 * Ordered sign-out purge (R-032 / D-021):
 * signOut(auth) -> terminate(db) -> clearIndexedDbPersistence(db) -> purgeLocalStore()
 */
export async function orderedSignOutPurge(): Promise<ServiceResult<{ purged: true }>> {
  try {
    const auth = getFirebaseAuth();
    await signOut(auth);
  } catch {
    // Continue local purge even if offline
  }

  try {
    const db = getFirebaseDb();
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch (e) {
    return err(
      makeError(
        'STORAGE_FAILED',
        e instanceof Error
          ? `Close other CareCircle tabs so local cache can be cleared: ${e.message}`
          : 'Failed to clear Firestore persistence',
        true
      )
    );
  }

  try {
    await purgeLocalStore();
    return ok({ purged: true });
  } catch (e) {
    return err(
      makeError('STORAGE_FAILED', e instanceof Error ? e.message : 'Failed to purge IndexedDB', true)
    );
  }
}
