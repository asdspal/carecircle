import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/app.css';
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
    if (path.startsWith('/doc/')) return <DocDetail id={path.slice('/doc/'.length)} />;
    if (path === '/meds') return <Meds />;
    if (path === '/reconcile') return <Reconcile />;
    if (path === '/deadlines') return <Deadlines />;
    if (path === '/search') return <Search onNavigate={navigate} />;
    if (path === '/circle') return <Circle />;
    if (path === '/settings') return <Settings />;
    return <Home onNavigate={navigate} />;
  }

  const navItems = [
    { href: '/', label: 'Home' },
    { href: '/capture', label: 'Capture' },
    { href: '/meds', label: 'Meds' },
    { href: '/reconcile', label: 'Reconcile' },
    { href: '/deadlines', label: 'Deadlines' },
    { href: '/search', label: 'Search' },
    { href: '/circle', label: 'Circle' },
    { href: '/settings', label: 'Settings' }
  ];

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header>
        <nav aria-label="Primary">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={path === item.href ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                navigate(item.href);
              }}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>
      <main id="main-content">{renderScreen()}</main>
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
