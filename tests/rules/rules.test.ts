import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-carecircle';
const DEMO_CIRCLE_ID = '00000000-0000-4000-8000-000000000001';
const PRIVATE_CIRCLE_ID = 'circle-private-001';

function parseEmulatorHost(): { host: string; port: number } {
  const raw = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080';
  const [host, portStr] = raw.split(':');
  return { host: host || '127.0.0.1', port: Number(portStr) || 8080 };
}

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const { host, port } = parseEmulatorHost();
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules, host, port },
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    // Seed private circle with owner 'owner-1' and pending invite 'inv-pending'
    await setDoc(doc(db, 'circles', PRIVATE_CIRCLE_ID), {
      ownerUid: 'owner-1',
      name: 'Chen Family Circle',
    });
    await setDoc(doc(db, 'circles', PRIVATE_CIRCLE_ID, 'members', 'owner-1'), {
      role: 'owner',
      uid: 'owner-1',
    });
    await setDoc(doc(db, 'circles', PRIVATE_CIRCLE_ID, 'invites', 'inv-pending'), {
      status: 'pending',
      invitedEmail: 'brother@example.com',
      role: 'contributor',
    });
    await setDoc(doc(db, 'circles', PRIVATE_CIRCLE_ID, 'invites', 'inv-consumed'), {
      status: 'accepted',
      invitedEmail: 'sister@example.com',
      role: 'viewer',
      acceptedBy: 'sister-1',
    });
    await setDoc(doc(db, 'circles', PRIVATE_CIRCLE_ID, 'records', 'rec-1'), {
      title: 'Private Discharge Summary',
    });

    // Seed fixed demo circle
    await setDoc(doc(db, 'circles', DEMO_CIRCLE_ID), {
      ownerUid: 'demo-owner',
      name: 'CareCircle Synthetic Demo',
    });
    await setDoc(doc(db, 'circles', DEMO_CIRCLE_ID, 'records', 'demo-rec-1'), {
      title: 'Synthetic Discharge Summary',
    });
  });
});

describe('Firestore security rules (M4.5 + M7.2)', () => {
  it('allows owner to read/write records and create a pending invite', async () => {
    const ownerDb = testEnv
      .authenticatedContext('owner-1', {
        email: 'owner@example.com',
        email_verified: true,
        firebase: { sign_in_provider: 'google.com' },
      })
      .firestore();

    await assertSucceeds(getDoc(doc(ownerDb, 'circles', PRIVATE_CIRCLE_ID, 'records', 'rec-1')));
    await assertSucceeds(
      setDoc(doc(ownerDb, 'circles', PRIVATE_CIRCLE_ID, 'invites', 'inv-new'), {
        status: 'pending',
        invitedEmail: 'caregiver@example.com',
        role: 'viewer',
      })
    );
  });

  it('allows invited user with verified matching email to accept invite in a batched write and write records', async () => {
    const brotherDb = testEnv
      .authenticatedContext('brother-1', {
        email: 'brother@example.com',
        email_verified: true,
        firebase: { sign_in_provider: 'google.com' },
      })
      .firestore();

    const batch = writeBatch(brotherDb);
    batch.set(doc(brotherDb, 'circles', PRIVATE_CIRCLE_ID, 'members', 'brother-1'), {
      role: 'contributor',
      inviteId: 'inv-pending',
    });
    batch.update(doc(brotherDb, 'circles', PRIVATE_CIRCLE_ID, 'invites', 'inv-pending'), {
      status: 'accepted',
      acceptedBy: 'brother-1',
    });
    await assertSucceeds(batch.commit());

    await assertSucceeds(
      setDoc(doc(brotherDb, 'circles', PRIVATE_CIRCLE_ID, 'records', 'rec-2'), {
        title: 'Added by brother',
      })
    );
  });

  it('allows anonymous demo viewer to read the fixed demo circle and its records', async () => {
    const anonDb = testEnv
      .authenticatedContext('anon-viewer', {
        firebase: { sign_in_provider: 'anonymous' },
      })
      .firestore();

    await assertSucceeds(getDoc(doc(anonDb, 'circles', DEMO_CIRCLE_ID)));
    await assertSucceeds(getDoc(doc(anonDb, 'circles', DEMO_CIRCLE_ID, 'records', 'demo-rec-1')));
  });

  // Negative case 1: uninvited self-join
  it('denies uninvited self-join to a circle', async () => {
    const strangerDb = testEnv
      .authenticatedContext('stranger-1', {
        email: 'stranger@example.com',
        email_verified: true,
        firebase: { sign_in_provider: 'google.com' },
      })
      .firestore();

    await assertFails(
      setDoc(doc(strangerDb, 'circles', PRIVATE_CIRCLE_ID, 'members', 'stranger-1'), {
        role: 'contributor',
        inviteId: 'non-existent',
      })
    );
  });

  // Negative case 2: redemption by a non-invited email
  it('denies invite redemption by a non-invited email', async () => {
    const wrongEmailDb = testEnv
      .authenticatedContext('attacker-1', {
        email: 'attacker@example.com',
        email_verified: true,
        firebase: { sign_in_provider: 'google.com' },
      })
      .firestore();

    await assertFails(
      setDoc(doc(wrongEmailDb, 'circles', PRIVATE_CIRCLE_ID, 'members', 'attacker-1'), {
        role: 'contributor',
        inviteId: 'inv-pending',
      })
    );
  });

  // Negative case 3: replay of a consumed invite
  it('denies replay of a consumed invite', async () => {
    const sisterDb = testEnv
      .authenticatedContext('sister-2', {
        email: 'sister@example.com',
        email_verified: true,
        firebase: { sign_in_provider: 'google.com' },
      })
      .firestore();

    await assertFails(
      setDoc(doc(sisterDb, 'circles', PRIVATE_CIRCLE_ID, 'members', 'sister-2'), {
        role: 'viewer',
        inviteId: 'inv-consumed',
      })
    );
    await assertFails(
      updateDoc(doc(sisterDb, 'circles', PRIVATE_CIRCLE_ID, 'invites', 'inv-consumed'), {
        status: 'accepted',
        acceptedBy: 'sister-2',
      })
    );
  });

  // Negative case 4: self-granted owner role
  it('denies self-granted owner role on membership or invite', async () => {
    const brotherDb = testEnv
      .authenticatedContext('brother-1', {
        email: 'brother@example.com',
        email_verified: true,
        firebase: { sign_in_provider: 'google.com' },
      })
      .firestore();

    await assertFails(
      setDoc(doc(brotherDb, 'circles', PRIVATE_CIRCLE_ID, 'members', 'brother-1'), {
        role: 'owner',
        inviteId: 'inv-pending',
      })
    );
  });

  // Negative case 5: anonymous self-join or read outside the fixed demo circle
  it('denies anonymous self-join or read outside the fixed demo circle', async () => {
    const anonDb = testEnv
      .authenticatedContext('anon-1', {
        firebase: { sign_in_provider: 'anonymous' },
      })
      .firestore();

    await assertFails(getDoc(doc(anonDb, 'circles', PRIVATE_CIRCLE_ID)));
    await assertFails(getDoc(doc(anonDb, 'circles', PRIVATE_CIRCLE_ID, 'records', 'rec-1')));
    await assertFails(
      setDoc(doc(anonDb, 'circles', PRIVATE_CIRCLE_ID, 'members', 'anon-1'), {
        role: 'viewer',
      })
    );
  });

  // Negative case 6: record write by an anonymous demo viewer
  it('denies record write by an anonymous demo viewer', async () => {
    const anonDb = testEnv
      .authenticatedContext('anon-viewer', {
        firebase: { sign_in_provider: 'anonymous' },
      })
      .firestore();

    await assertFails(
      setDoc(doc(anonDb, 'circles', DEMO_CIRCLE_ID, 'records', 'demo-write-attempt'), {
        title: 'Should fail',
      })
    );
  });
});
