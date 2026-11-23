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
    <section>
      <div className="page-header">
        <div>
          <h1>Medication List</h1>
          <p className="page-lead">
            Displays medications verbatim from your captured documents. CareCircle never
            calculates, adjusts, or recommends dosages.
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Recorded Medications ({meds.length})</h2>
        </div>
        {meds.length === 0 ? (
          <div className="panel-body">No medications recorded yet.</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Medication</th>
                <th>Schedule as Written</th>
                <th>Source Document</th>
              </tr>
            </thead>
            <tbody>
              {meds.map((m, idx) => (
                <tr key={idx}>
                  <td>
                    <strong>{m.name}</strong>
                  </td>
                  <td>{m.asWrittenSchedule}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{m.sourceTitle}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
