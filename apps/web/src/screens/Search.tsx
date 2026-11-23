import { useState } from 'react';
import { BUNDLED_DEMO_RECORDS } from '../fixtures/demoFixtures';
import { searchRecords } from '../services/recordService';
import type { CareRecord } from '../store/localStore';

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
    <section className="card">
      <h1>Search Care Records (Offline Index)</h1>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <input
          type="search"
          aria-label="Search records"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search medications, providers, or bills (e.g. Lisinopril)..."
        />
        <button type="button" className="primary" onClick={handleSearch}>
          Search
        </button>
      </div>
      <div style={{ marginTop: '1rem' }}>
        {results.map((r) => (
          <article key={r.id} className="card">
            <h3>{r.title}</h3>
            <p>{r.summary}</p>
            <button type="button" onClick={() => onNavigate(`/doc/${r.id}`)}>
              Open
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
