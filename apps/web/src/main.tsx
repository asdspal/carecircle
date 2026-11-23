import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/app.css';
import {
  IconCapture,
  IconClock,
  IconHome,
  IconMeds,
  IconReconcile,
  IconSearch,
  IconSettings,
  IconShield,
  IconSunMoon,
  IconUsers
} from './components/Icons';
import { Home } from './screens/Home';
import { Capture } from './screens/Capture';
import { DocDetail } from './screens/DocDetail';
import { Meds } from './screens/Meds';
import { Reconcile } from './screens/Reconcile';
import { Deadlines } from './screens/Deadlines';
import { Search } from './screens/Search';
import { Circle } from './screens/Circle';
import { Settings } from './screens/Settings';

export function App() {
  const [path, setPath] = useState<string>(() => window.location.pathname || '/');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('carecircle_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('carecircle_theme', theme);
  }, [theme]);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigate(next: string) {
    if (next !== path) {
      window.history.pushState({}, '', next);
      setPath(next);
    }
  }

  function renderScreen() {
    if (path === '/' || path === '') return <Home onNavigate={navigate} />;
    if (path === '/capture') return <Capture onNavigate={navigate} />;
    if (path.startsWith('/doc/')) return <DocDetail id={path.slice('/doc/'.length)} onNavigate={navigate} />;
    if (path === '/meds') return <Meds />;
    if (path === '/reconcile') return <Reconcile />;
    if (path === '/deadlines') return <Deadlines />;
    if (path === '/search') return <Search onNavigate={navigate} />;
    if (path === '/circle') return <Circle />;
    if (path === '/settings') return <Settings />;
    return <Home onNavigate={navigate} />;
  }

  const primaryNav = [
    { href: '/', label: 'Overview', icon: <IconHome /> },
    { href: '/capture', label: 'Capture', icon: <IconCapture /> },
    { href: '/meds', label: 'Medications', icon: <IconMeds /> },
    { href: '/reconcile', label: 'Reconcile Bills', icon: <IconReconcile /> },
    { href: '/deadlines', label: 'Deadlines', icon: <IconClock /> },
    { href: '/search', label: 'Search', icon: <IconSearch /> }
  ];

  const secondaryNav = [
    { href: '/circle', label: 'Family Circle', icon: <IconUsers /> },
    { href: '/settings', label: 'Diagnostics', icon: <IconSettings /> }
  ];

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <div className="app-shell">
        <aside className="side-rail">
          <div className="brand-lockup">
            <span className="brand-mark">
              <IconShield />
            </span>
            <div>
              <span className="brand-name">CareCircle</span>
              <span className="brand-sub">Private Care Ledger</span>
            </div>
          </div>

          <nav className="rail-nav" aria-label="Primary">
            <span className="rail-section-label">Care Workspace</span>
            {primaryNav.map((item) => (
              <a
                key={item.href}
                className="rail-link"
                href={item.href}
                aria-current={path === item.href ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.href);
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </a>
            ))}

            <span className="rail-section-label">Sync &amp; System</span>
            {secondaryNav.map((item) => (
              <a
                key={item.href}
                className="rail-link"
                href={item.href}
                aria-current={path === item.href ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.href);
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </a>
            ))}
          </nav>

          <div className="rail-footer">
            <div className="vault-status">
              <span className="vault-dot" aria-hidden="true" />
              <span>Local Vault · Synthetic Demo</span>
            </div>
            <button
              type="button"
              className="ghost"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              style={{ justifyContent: 'flex-start' }}
            >
              <IconSunMoon />
              <span>{theme === 'light' ? 'Switch to Dark Room' : 'Switch to Light Paper'}</span>
            </button>
          </div>
        </aside>

        <main id="main-content" className="workspace-main">
          {renderScreen()}
        </main>
      </div>
    </>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
