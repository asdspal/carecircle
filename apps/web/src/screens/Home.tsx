import { useEffect, useState } from 'react';
import { BUNDLED_DEMO_RECORDS } from '../fixtures/demoFixtures';
import { listRecords } from '../services/recordService';
import type { CareRecord } from '../store/localStore';
import { IconCapture, IconReconcile } from '../components/Icons';

interface HomeProps {
  onNavigate: (path: string) => void;
}

export function Home({ onNavigate }: HomeProps) {
  const [records, setRecords] = useState<CareRecord[]>(BUNDLED_DEMO_RECORDS);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await listRecords();
      if (active && res.ok && res.data.length > 0) {
        setRecords([...res.data, ...BUNDLED_DEMO_RECORDS]);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const upcomingObligations = records.flatMap((r) =>
    r.obligations.map((o) => ({ ...o, recordTitle: r.title, recordId: r.id }))
  );

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Care Records</h1>
          <p className="page-lead">
            Private, offline-first summaries and structured obligations for your care circle. Every
            record stays on this device unless you explicitly choose to share or escalate it.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => onNavigate('/reconcile')}>
            <IconReconcile />
            <span>Reconcile EOB &amp; Bill</span>
          </button>
          <button type="button" className="primary" onClick={() => onNavigate('/capture')}>
            <IconCapture />
            <span>Capture Document</span>
          </button>
        </div>
      </div>

      <div className="split-workspace">
        <div className="panel">
          <div className="panel-header">
            <h2>Captured Documents ({records.length})</h2>
            <span className="tabular" style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
              Ordered newest first
            </span>
          </div>
          <ul className="ledger-list">
            {records.map((rec) => (
              <li key={rec.id} className="ledger-row">
                <div className="ledger-row-top">
                  <h3 className="ledger-title">{rec.title}</h3>
                  <span
                    className={
                      rec.inferenceSource === 'ON_DEVICE'
                        ? 'badge badge-ondevice'
                        : rec.inferenceSource === 'IN_CLOUD'
                          ? 'badge badge-incloud'
                          : 'badge badge-manual'
                    }
                  >
                    {rec.inferenceSource === 'ON_DEVICE'
                      ? 'source: on-device'
                      : rec.inferenceSource === 'IN_CLOUD'
                        ? 'source: in-cloud'
                        : 'source: manual'}
                  </span>
                </div>
                <p className="ledger-summary">{rec.summary}</p>
                <div className="ledger-meta">
                  <span>
                    Level: <strong>{rec.readingLevel}</strong> · Sync: <strong>{rec.syncState}</strong>
                  </span>
                  <button type="button" onClick={() => onNavigate(`/doc/${rec.id}`)}>
                    Open Record
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="panel-tinted">
            <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.0625rem' }}>Billing Watch</h2>
            <p style={{ margin: '0 0 0.85rem', fontSize: '0.9375rem', color: 'var(--text-secondary)' }}>
              Synthetic EOB &amp; statement pair shows a{' '}
              <strong className="tabular" style={{ color: 'var(--danger-600)' }}>
                $340.00
              </strong>{' '}
              laboratory discrepancy (CPT 80053).
            </p>
            <button type="button" className="secondary" onClick={() => onNavigate('/reconcile')}>
              Inspect Mismatch &amp; Script
            </button>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2>Upcoming Deadlines</h2>
            </div>
            <ul className="ledger-list">
              {upcomingObligations.length === 0 ? (
                <li className="ledger-row">No obligations extracted yet.</li>
              ) : (
                upcomingObligations.map((ob, idx) => (
                  <li key={idx} className="ledger-row">
                    <div className="ledger-row-top">
                      <strong className="tabular" style={{ fontSize: '0.875rem', color: 'var(--brand-700)' }}>
                        {ob.dueDate ?? 'No due date'}
                      </strong>
                      {ob.amount && (
                        <strong className="tabular" style={{ fontSize: '0.875rem' }}>
                          {ob.amount}
                        </strong>
                      )}
                    </div>
                    <span style={{ fontSize: '0.9rem' }}>{ob.description}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}
