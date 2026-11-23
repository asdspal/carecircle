import { useEffect, useState } from 'react';
import { BUNDLED_DEMO_RECORDS } from '../fixtures/demoFixtures';
import { listRecords } from '../services/recordService';
import type { CareRecord } from '../store/localStore';

export function Deadlines() {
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

  const obligations = records.flatMap((r) =>
    r.obligations.map((o) => ({ ...o, sourceTitle: r.title }))
  );

  return (
    <section className="card">
      <h1>Obligations &amp; Deadlines</h1>
      {obligations.length === 0 ? (
        <p>No deadlines extracted yet.</p>
      ) : (
        <ul>
          {obligations.map((o, idx) => (
            <li key={idx}>
              <strong>{o.dueDate ?? 'No date'}</strong>: {o.description}{' '}
              {o.amount ? `(${o.amount})` : ''} <em>— {o.sourceTitle}</em>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
