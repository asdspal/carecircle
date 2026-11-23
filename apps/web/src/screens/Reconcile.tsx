import { useState } from 'react';
import { formatCents, type ReconciliationResult } from '@carecircle/shared-reconcile';
import { getSampleReconciliationFixture, runReconciliation } from '../services/reconciliationService';

export function Reconcile() {
  const [result, setResult] = useState<ReconciliationResult | null>(null);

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
    }
  }

  return (
    <section className="card">
      <h1>EOB &amp; Medical Bill Reconciliation</h1>
      <p>
        Compares an Explanation of Benefits (EOB) against a provider bill using exact integer-cent
        arithmetic (zero LLM-invented numbers) and evaluates 5 innocent billing explanations.
      </p>
      <button type="button" className="primary" onClick={handleRunSample}>
        Run Synthetic $340 Mismatch Demo
      </button>

      {result && (
        <div className="grid-2" style={{ marginTop: '1rem' }}>
          <div className="card">
            <h2>Line-Level Findings</h2>
            <p>
              <strong>Total Billed:</strong> {formatCents(result.totalBilledCents)} ·{' '}
              <strong>EOB Patient Owes:</strong> {formatCents(result.totalEobPatientOwesCents)} ·{' '}
              <strong>Difference:</strong> {formatCents(result.totalDifferenceCents)}
            </p>
            {result.mismatches.map((m) => (
              <div key={m.billLineId} className="banner-error">
                <strong>{m.billDescription}</strong>: {m.reason}
              </div>
            ))}
            <h3>5 Innocent Explanation Checks</h3>
            <ul>
              {result.innocentExplanations.map((chk) => (
                <li key={chk.code}>
                  <strong>{chk.code}</strong> [{chk.status}]: {chk.explanation}
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <h2>Factual Billing Inquiry Script</h2>
            <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
              {result.disputeScript}
            </pre>
          </div>
        </div>
      )}
    </section>
  );
}
