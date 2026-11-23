import { useEffect, useState } from 'react';
import { getRecord } from '../services/recordService';
import { BUNDLED_DEMO_RECORDS } from '../fixtures/demoFixtures';
import type { CareRecord } from '../store/localStore';

interface DocDetailProps {
  id: string;
}

export function DocDetail({ id }: DocDetailProps) {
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
      <div className="card banner-error" role="alert">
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
    <article className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <h1>{record.title}</h1>
        <span className={badgeClass}>{badgeLabel}</span>
      </div>
      <p>
        <strong>Reading Level:</strong> {record.readingLevel} · <strong>Sync State:</strong>{' '}
        {record.syncState}
      </p>

      <section>
        <h2>Plain-Language Summary</h2>
        <p>{record.summary}</p>
        <p className="banner-warn">
          CareCircle explains and organizes your documents only. It never diagnoses, triages, or
          calculates medication dosages. Always confirm medical questions with your care team.
        </p>
      </section>

      {record.medications.length > 0 && (
        <section>
          <h2>Medications (As Written — No Dosage Calculation)</h2>
          <ul>
            {record.medications.map((m, idx) => (
              <li key={idx}>
                <strong>{m.name}</strong>: {m.asWrittenSchedule}
              </li>
            ))}
          </ul>
        </section>
      )}

      {record.appointments.length > 0 && (
        <section>
          <h2>Appointments &amp; Follow-Ups</h2>
          <ul>
            {record.appointments.map((a, idx) => (
              <li key={idx}>
                <strong>{a.provider}</strong> ({a.date}) — {a.purpose}
              </li>
            ))}
          </ul>
        </section>
      )}

      {record.obligations.length > 0 && (
        <section>
          <h2>Obligations &amp; Deadlines</h2>
          <ul>
            {record.obligations.map((o, idx) => (
              <li key={idx}>
                {o.description} {o.dueDate ? `— Due: ${o.dueDate}` : ''} {o.amount ? `(${o.amount})` : ''}
              </li>
            ))}
          </ul>
        </section>
      )}

      {record.questionsToAsk.length > 0 && (
        <section>
          <h2>Questions to Ask the Doctor</h2>
          <ul>
            {record.questionsToAsk.map((q, idx) => (
              <li key={idx}>{q}</li>
            ))}
          </ul>
        </section>
      )}

      {record.warningSigns.length > 0 && (
        <section>
          <h2>Warning Signs (Verbatim From Document)</h2>
          <div className="banner-error">
            <ul>
              {record.warningSigns.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
            <p>
              <strong>Note:</strong> Call your care team or emergency services if any listed sign
              appears. CareCircle does not provide triage.
            </p>
          </div>
        </section>
      )}
    </article>
  );
}
