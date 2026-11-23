import { useEffect, useState } from 'react';
import { getRecord } from '../services/recordService';
import { BUNDLED_DEMO_RECORDS } from '../fixtures/demoFixtures';
import type { CareRecord } from '../store/localStore';

interface DocDetailProps {
  id: string;
  onNavigate?: (path: string) => void;
}

export function DocDetail({ id, onNavigate }: DocDetailProps) {
  const [record, setRecord] = useState<CareRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const demoHit = BUNDLED_DEMO_RECORDS.find((r) => r.id === id);
      if (demoHit) {
        if (active) setRecord(demoHit);
        return;
      }
      const res = await getRecord(id);
      if (!active) return;
      if (res.ok) {
        setRecord(res.data);
      } else {
        setError(res.error.message);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  if (error) {
    return (
      <div className="notice notice-error" role="alert">
        {error}
      </div>
    );
  }

  if (!record) {
    return <p>Loading record...</p>;
  }

  const badgeClass =
    record.inferenceSource === 'ON_DEVICE'
      ? 'badge badge-ondevice'
      : record.inferenceSource === 'IN_CLOUD'
        ? 'badge badge-incloud'
        : 'badge badge-manual';
  const badgeLabel =
    record.inferenceSource === 'ON_DEVICE'
      ? 'source: on-device'
      : record.inferenceSource === 'IN_CLOUD'
        ? 'source: in-cloud'
        : 'source: manual';

  return (
    <article>
      <div className="page-header">
        <div>
          <h1>{record.title}</h1>
          <p className="page-lead">
            Reading level: <strong>{record.readingLevel}</strong> · Sync state:{' '}
            <strong>{record.syncState}</strong>
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <span className={badgeClass}>{badgeLabel}</span>
          {onNavigate && (
            <button type="button" onClick={() => onNavigate('/')}>
              Back to Overview
            </button>
          )}
        </div>
      </div>

      <div className="split-workspace">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <section className="panel">
            <div className="panel-header">
              <h2>Plain-Language Summary</h2>
            </div>
            <div className="panel-body">
              <p style={{ marginTop: 0, maxWidth: '65ch' }}>{record.summary}</p>
              <p className="notice notice-warn" style={{ marginBottom: 0 }}>
                CareCircle explains and organizes your documents only. It never diagnoses, triages,
                or calculates medication dosages. Always confirm medical questions with your care
                team.
              </p>
            </div>
          </section>

          {record.medications.length > 0 && (
            <section className="panel">
              <div className="panel-header">
                <h2>Medications (As Written)</h2>
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Medication</th>
                    <th>Schedule as Written</th>
                  </tr>
                </thead>
                <tbody>
                  {record.medications.map((m, idx) => (
                    <tr key={idx}>
                      <td>
                        <strong>{m.name}</strong>
                      </td>
                      <td>{m.asWrittenSchedule}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {record.appointments.length > 0 && (
            <section className="panel">
              <div className="panel-header">
                <h2>Appointments &amp; Follow-Ups</h2>
              </div>
              <ul className="ledger-list">
                {record.appointments.map((a, idx) => (
                  <li key={idx} className="ledger-row">
                    <div className="ledger-row-top">
                      <strong>{a.provider}</strong>
                      <span className="tabular" style={{ fontSize: '0.875rem', color: 'var(--brand-700)' }}>
                        {a.date}
                      </span>
                    </div>
                    <span style={{ color: 'var(--text-secondary)' }}>{a.purpose}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {record.warningSigns.length > 0 && (
            <section className="panel">
              <div className="panel-header">
                <h2 style={{ color: 'var(--danger-600)' }}>Warning Signs (Verbatim)</h2>
              </div>
              <div className="panel-body">
                <div className="notice notice-error" style={{ marginTop: 0 }}>
                  <ul style={{ margin: 0, paddingLeft: '1.15rem' }}>
                    {record.warningSigns.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
                <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  Call your care team or emergency services if any listed sign appears. CareCircle
                  does not provide triage.
                </p>
              </div>
            </section>
          )}

          {record.obligations.length > 0 && (
            <section className="panel">
              <div className="panel-header">
                <h2>Obligations &amp; Deadlines</h2>
              </div>
              <ul className="ledger-list">
                {record.obligations.map((o, idx) => (
                  <li key={idx} className="ledger-row">
                    <strong className="tabular">{o.dueDate ?? 'No date'}</strong>
                    <span>
                      {o.description} {o.amount ? `(${o.amount})` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {record.questionsToAsk.length > 0 && (
            <section className="panel">
              <div className="panel-header">
                <h2>Questions to Ask the Doctor</h2>
              </div>
              <ul className="ledger-list">
                {record.questionsToAsk.map((q, idx) => (
                  <li key={idx} className="ledger-row">
                    {q}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </article>
  );
}
