import { useState } from 'react';
import { formatCents, type ReconciliationResult } from '@carecircle/shared-reconcile';
import { getSampleReconciliationFixture, runReconciliation } from '../services/reconciliationService';
import { IconCopy, IconReconcile } from '../components/Icons';

export function Reconcile() {
  const [result, setResult] = useState<ReconciliationResult | null>(null);
  const [copied, setCopied] = useState(false);

  function handleRunSample() {
    const sample = getSampleReconciliationFixture();
    const res = runReconciliation(
      sample.eobDocId,
      sample.billDocId,
      sample.billLines,
      sample.eobLines
    );
    if (res.ok) {
      setResult(res.data);
      setCopied(false);
    }
  }

  async function handleCopyScript() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.disputeScript);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>EOB &amp; Medical Bill Reconciliation</h1>
          <p className="page-lead">
            Compares an Explanation of Benefits (EOB) against a provider bill in exact integer
            cents (zero LLM-invented numbers) and evaluates five innocent billing explanations.
          </p>
        </div>
        <button type="button" className="primary" onClick={handleRunSample}>
          <IconReconcile />
          <span>Run Synthetic $340 Mismatch Demo</span>
        </button>
      </div>

      {!result ? (
        <div className="panel-tinted">
          <p style={{ margin: 0 }}>
            Select <strong>Run Synthetic $340 Mismatch Demo</strong> to compare the synthetic
            Valley Medical Group statement against the matching EOB and generate a factual billing
            inquiry script.
          </p>
        </div>
      ) : (
        <div className="split-workspace">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="panel">
              <div className="panel-header">
                <h2>Line-Level Comparison</h2>
                <span className="badge badge-danger tabular">
                  Net Difference: {formatCents(result.totalDifferenceCents)}
                </span>
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th className="num">Billed</th>
                    <th className="num">EOB Owes</th>
                    <th className="num">Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {result.mismatches.map((m) => (
                    <tr key={m.billLineId}>
                      <td>
                        <strong>{m.billDescription}</strong>
                        <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                          {m.reason}
                        </div>
                      </td>
                      <td className="num">{formatCents(m.billAmountCents)}</td>
                      <td className="num">{formatCents(m.eobPatientOwesCents)}</td>
                      <td className="num" style={{ color: 'var(--danger-600)', fontWeight: 700 }}>
                        {formatCents(m.differenceCents)}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td>
                      <strong>Totals</strong>
                    </td>
                    <td className="num">
                      <strong>{formatCents(result.totalBilledCents)}</strong>
                    </td>
                    <td className="num">
                      <strong>{formatCents(result.totalEobPatientOwesCents)}</strong>
                    </td>
                    <td className="num">
                      <strong>{formatCents(result.totalDifferenceCents)}</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h2>Five Innocent Explanation Checks</h2>
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Check</th>
                    <th>Status</th>
                    <th>Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {result.innocentExplanations.map((chk) => (
                    <tr key={chk.code}>
                      <td>
                        <strong>{chk.code}</strong>
                      </td>
                      <td>
                        <span
                          className={
                            chk.status === 'FLAGGED'
                              ? 'badge badge-danger'
                              : chk.status === 'CLEAR'
                                ? 'badge badge-ondevice'
                                : 'badge badge-manual'
                          }
                        >
                          {chk.status}
                        </span>
                      </td>
                      <td>{chk.explanation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="panel">
            <div className="panel-header">
              <h2>Factual Billing Inquiry Script</h2>
              <button type="button" onClick={handleCopyScript}>
                <IconCopy />
                <span>{copied ? 'Copied' : 'Copy Script'}</span>
              </button>
            </div>
            <div className="panel-body">
              <pre className="script-box">{result.disputeScript}</pre>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
