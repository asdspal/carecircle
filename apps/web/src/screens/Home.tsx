import { useEffect, useState } from 'react';
import { BUNDLED_DEMO_RECORDS } from '../fixtures/demoFixtures';
import { listRecords } from '../services/recordService';
import type { CareRecord } from '../store/localStore';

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

  return (
    <section>
      <div className="card">
        <h1>CareCircle — Private Caregiver Command Center</h1>
        <p>
          Capture care documents on-device (offline-ready, zero silent cloud uploads), track
          medications &amp; deadlines, and reconcile EOBs against medical bills.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button type="button" className="primary" onClick={() => onNavigate('/capture')}>
            Capture Document
          </button>
          <button type="button" onClick={() => onNavigate('/reconcile')}>
            Reconcile EOB &amp; Bill
          </button>
          <button type="button" onClick={() => onNavigate('/search')}>
            Search Offline Records
          </button>
        </div>
      </div>

      <h2>Care Records (Local &amp; Synthetic Demo)</h2>
      {records.map((rec) => (
        <article key={rec.id} className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0 }}>{rec.title}</h3>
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
          <p>{rec.summary}</p>
          <button type="button" onClick={() => onNavigate(`/doc/${rec.id}`)}>
            Open Record
          </button>
        </article>
      ))}
    </section>
  );
}
