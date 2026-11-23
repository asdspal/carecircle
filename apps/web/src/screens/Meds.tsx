import { useEffect, useState } from 'react';
import { BUNDLED_DEMO_RECORDS } from '../fixtures/demoFixtures';
import { listRecords } from '../services/recordService';
import type { CareRecord } from '../store/localStore';

export function Meds() {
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

  const meds = records.flatMap((r) =>
    r.medications.map((m) => ({ ...m, sourceTitle: r.title }))
  );

  return (
    <section className="card">
      <h1>Medication List (Source-Factual Only)</h1>
      <p className="banner-warn">
        Displays medications exactly as written on captured documents. CareCircle never calculates,
        adjusts, or recommends dosages.
      </p>
      {meds.length === 0 ? (
        <p>No medications recorded yet.</p>
      ) : (
        <ul>
          {meds.map((m, idx) => (
            <li key={idx}>
              <strong>{m.name}</strong> — {m.asWrittenSchedule} <em>({m.sourceTitle})</em>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
