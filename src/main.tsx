import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ThemeProvider} from './context/ThemeContext.tsx';
import {KnownUsersProvider} from './context/KnownUsersContext.tsx';
import './index.css';

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{children: React.ReactNode}, BoundaryState> {
  state: BoundaryState = {hasError: false, message: ''};

  static getDerivedStateFromError(error: unknown): BoundaryState {
    const msg = error instanceof Error ? error.message : String(error || 'Terjadi kesalahan tampilan');
    return {hasError: true, message: msg};
  }

  componentDidCatch(error: unknown) {
    console.error('[AppErrorBoundary]', error);
    const msg = error instanceof Error ? error.message : String(error || '');
    if (/Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk/i.test(msg)) {
      try {
        const key = 'nz_chunk_reload_ts';
        const last = Number(sessionStorage.getItem(key) || '0');
        if (!last || Date.now() - last > 15000) {
          sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
        }
      } catch {
        // ignore storage restrictions
      }
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            background: '#000000',
            color: '#FFFFFF',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            textAlign: 'center',
            gap: '14px',
          }}
        >
          <div style={{fontSize: '18px', fontWeight: 800, letterSpacing: '-0.02em'}}>
            NONGKRONG <span style={{color: '#FACC15'}}>ZONE.</span>
          </div>
          <p style={{fontSize: '13px', color: '#9CA3AF', maxWidth: '300px', lineHeight: 1.5}}>
            Tampilan perlu dimuat ulang sebentar agar sinkron dengan versi terbaru.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              height: '38px',
              padding: '0 20px',
              borderRadius: '9999px',
              background: '#FACC15',
              color: '#000000',
              fontSize: '13px',
              fontWeight: 700,
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Muat Ulang
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <ThemeProvider>
      <KnownUsersProvider>
        <App />
      </KnownUsersProvider>
    </ThemeProvider>
  </AppErrorBoundary>
);


