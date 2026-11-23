import { useState } from 'react';
import {
  getCurrentSession,
  orderedSignOutPurge,
  signInDemoViewer,
  signInWithGoogle,
  type SessionInfo
} from '../services/authService';
import {
  createCircle,
  createInvite,
  isCircleSyncConsented,
  setCircleSyncConsent
} from '../services/circleService';

export function Circle() {
  const [session, setSession] = useState<SessionInfo | null>(() => getCurrentSession());
  const [circleName, setCircleName] = useState('Mom Care Circle');
  const [circleId, setCircleId] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [syncConsented, setSyncConsented] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  async function handleGoogleSignIn() {
    setErrMsg(null);
    const res = await signInWithGoogle();
    if (res.ok) {
      setSession(res.data);
      setMsg(`Signed in as ${res.data.email ?? res.data.uid}`);
    } else {
      setErrMsg(res.error.message);
    }
  }

  async function handleDemoViewer() {
    setErrMsg(null);
    const res = await signInDemoViewer();
    if (res.ok) {
      setSession(res.data);
      setMsg('Signed in as Anonymous Demo Viewer (read-only demo circle).');
    } else {
      setErrMsg(res.error.message);
    }
  }

  async function handleCreateCircle() {
    setErrMsg(null);
    const res = await createCircle(circleName);
    if (res.ok) {
      setCircleId(res.data.circleId);
      setSyncConsented(isCircleSyncConsented(res.data.circleId));
      setMsg(`Created circle "${res.data.name}" (${res.data.circleId}).`);
    } else {
      setErrMsg(res.error.message);
    }
  }

  async function handleInvite() {
    if (!circleId || !inviteEmail) {
      setErrMsg('Create or enter a Circle ID and invitee email first.');
      return;
    }
    setErrMsg(null);
    const res = await createInvite(circleId, inviteEmail, 'contributor');
    if (res.ok) {
      setMsg(`Pending invite created (${res.data.inviteId}) for ${inviteEmail}.`);
    } else {
      setErrMsg(res.error.message);
    }
  }

  function handleToggleSyncConsent() {
    if (!circleId) return;
    const next = !syncConsented;
    setCircleSyncConsent(circleId, next);
    setSyncConsented(next);
    setMsg(
      next
        ? 'Circle sync consent GRANTED: derived records (never raw images) may sync to this circle.'
        : 'Circle sync consent REVOKED: records stay strictly local.'
    );
  }

  async function handleSignOutPurge() {
    setErrMsg(null);
    const res = await orderedSignOutPurge();
    if (res.ok) {
      setSession(null);
      setCircleId('');
      setSyncConsented(false);
      setMsg('Signed out and purged local IndexedDB + Firestore cache (R-032).');
    } else {
      setErrMsg(res.error.message);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Family Care Circle &amp; Sync</h1>
          <p className="page-lead">
            Records stay strictly on this device until you sign in, create or join a circle, and
            explicitly toggle Circle Sync Consent for derived fields.
          </p>
        </div>
        {!session ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
            <button type="button" className="primary" onClick={handleGoogleSignIn}>
              Sign In with Google
            </button>
            <button type="button" onClick={handleDemoViewer}>
              Anonymous Demo Viewer
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <span className="badge badge-ondevice">
              {session.mode} ({session.email ?? session.uid})
            </span>
            <button type="button" onClick={handleSignOutPurge}>
              Sign Out &amp; Purge Local Cache
            </button>
          </div>
        )}
      </div>

      <div className="split-even">
        <div className="panel">
          <div className="panel-header">
            <h2>1. Create Circle</h2>
          </div>
          <div className="panel-body">
            <div className="field-group">
              <label className="field-label" htmlFor="circle-name-input">
                Circle Name
              </label>
              <input
                id="circle-name-input"
                type="text"
                value={circleName}
                onChange={(e) => setCircleName(e.target.value)}
              />
            </div>
            <button type="button" className="secondary" onClick={handleCreateCircle}>
              Create Circle
            </button>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2>2. Invite &amp; Sync Consent</h2>
          </div>
          <div className="panel-body">
            <div className="field-group">
              <label className="field-label" htmlFor="circle-id-input">
                Circle ID
              </label>
              <input
                id="circle-id-input"
                type="text"
                value={circleId}
                onChange={(e) => setCircleId(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="invite-email-input">
                Invitee Email
              </label>
              <input
                id="invite-email-input"
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="sibling@example.com"
              />
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button type="button" onClick={handleInvite}>
                Send Pending Invite
              </button>
              <button type="button" onClick={handleToggleSyncConsent} disabled={!circleId}>
                {syncConsented ? 'Revoke Sync Consent' : 'Grant Circle Sync Consent'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {msg && <p className="notice notice-info">{msg}</p>}
      {errMsg && <p className="notice notice-error">{errMsg}</p>}
    </section>
  );
}
