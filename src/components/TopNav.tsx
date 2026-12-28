import React from 'react';
import {
  Award,
  LogOut,
  Moon,
  Sun,
} from 'lucide-react';
import { PageId, RegisteredUser, ThemeMode } from '../types/app';

interface TopNavProps {
  currentPage: PageId;
  pageNumber: number;
  totalPageCount: number;
  user: RegisteredUser | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigate: (page: PageId) => void;
  onLogout: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  currentPage,
  pageNumber,
  totalPageCount,
  user,
  theme,
  onToggleTheme,
  onNavigate,
  onLogout,
}) => {
  return (
    <header className="top-nav">
      <button
        type="button"
        className="brand-mark"
        onClick={() => onNavigate(user ? 'selection' : 'register')}
      >
        <div className="brand-cube">
          <img src="/app-logo.png" alt="App Logo" className="app-logo-img" />
        </div>
        <div>
          <div
            className="font-display"
            style={{ fontWeight: 700, fontSize: '1.05rem', lineHeight: 1.1 }}
          >
            Aetheris Academy
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            {`Page ${pageNumber} of ${totalPageCount} • Rare Learning Studio`}
          </div>
        </div>
      </button>

      <div className="nav-actions">
        {user && (
          <>
            <button
              type="button"
              className={`btn-glass${currentPage === 'conclusion' ? ' is-active' : ''}`}
              onClick={() => onNavigate('conclusion')}
              style={{
                borderColor:
                  currentPage === 'conclusion'
                    ? 'var(--accent-primary)'
                    : undefined,
              }}
            >
              <Award size={16} />
              <span>Conclusion</span>
            </button>
          </>
        )}

        <button
          type="button"
          className="btn-glass"
          onClick={onToggleTheme}
          title={`Switch to ${theme === 'light' ? 'Night' : 'Light'} mode`}
        >
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          <span>{theme === 'light' ? 'Night' : 'Light'}</span>
        </button>

        {user && (
          <div
            className="glass-pill"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 12px',
              fontSize: '0.82rem',
            }}
          >
            <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
              {user.gmail}
            </span>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              style={{
                background: 'none',
                border: 'none',
                padding: 2,
                cursor: 'pointer',
                color: 'var(--text-muted)',
                display: 'inline-flex',
              }}
            >
              <LogOut size={14} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
