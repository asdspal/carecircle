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
    <section>
      <div className="page-header">
        <div>
          <h1>Obligations &amp; Deadlines</h1>
          <p className="page-lead">
            Follow-up dates, referral deadlines, and statement due dates extracted from local
            records.
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Scheduled Obligations ({obligations.length})</h2>
        </div>
        {obligations.length === 0 ? (
          <div className="panel-body">No deadlines extracted yet.</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Due Date</th>
                <th>Obligation</th>
                <th className="num">Amount</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {obligations.map((o, idx) => (
                <tr key={idx}>
                  <td className="tabular">
                    <strong>{o.dueDate ?? 'Unscheduled'}</strong>
                  </td>
                  <td>{o.description}</td>
                  <td className="num">{o.amount ?? '—'}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{o.sourceTitle}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
