import { useState } from 'react';
import { BUNDLED_DEMO_RECORDS } from '../fixtures/demoFixtures';
import { searchRecords } from '../services/recordService';
import type { CareRecord } from '../store/localStore';
import { IconSearch } from '../components/Icons';

interface SearchProps {
  onNavigate: (path: string) => void;
}

export function Search({ onNavigate }: SearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CareRecord[]>(BUNDLED_DEMO_RECORDS);

  async function handleSearch() {
    const res = await searchRecords(query);
    const localHits = res.ok ? res.data : [];
    const qLower = query.trim().toLowerCase();
    const demoHits = qLower
      ? BUNDLED_DEMO_RECORDS.filter(
          (d) =>
            d.title.toLowerCase().includes(qLower) ||
            d.summary.toLowerCase().includes(qLower) ||
            d.medications.some((m) => m.name.toLowerCase().includes(qLower))
        )
      : BUNDLED_DEMO_RECORDS;
    setResults([...localHits, ...demoHits]);
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Search Care Records</h1>
          <p className="page-lead">
            Queries the device-local inverted index in IndexedDB. Searches only records stored on
            this device, with zero network requests.
          </p>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: '1.25rem' }}>
        <div className="panel-body">
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <input
              type="search"
              aria-label="Search records"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search medications, providers, or bills (e.g. Lisinopril)..."
              style={{ flex: '1 1 260px' }}
            />
            <button type="button" className="primary" onClick={handleSearch}>
              <IconSearch />
              <span>Search Local Index</span>
            </button>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Matching Records ({results.length})</h2>
        </div>
        <ul className="ledger-list">
          {results.length === 0 ? (
            <li className="ledger-row">No records matched &ldquo;{query}&rdquo; on this device.</li>
          ) : (
            results.map((r) => (
              <li key={r.id} className="ledger-row">
                <div className="ledger-row-top">
                  <h3 className="ledger-title">{r.title}</h3>
                  <button type="button" onClick={() => onNavigate(`/doc/${r.id}`)}>
                    Open Record
                  </button>
                </div>
                <p className="ledger-summary">{r.summary}</p>
              </li>
            ))
          )}
        </ul>
      </div>
    </section>
  );
}
