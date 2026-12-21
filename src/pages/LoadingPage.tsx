import React, { useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

interface LoadingPageProps {
  totalPageCount: number;
  onComplete: () => void;
}

export const LoadingPage: React.FC<LoadingPageProps> = ({
  totalPageCount,
  onComplete,
}) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 2300;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (pct < 100) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    const timer = window.setTimeout(() => {
      onComplete();
    }, 2550);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [onComplete]);

  return (
    <section className="loading-screen" aria-label="Page 1 Loading Screen">
      <div className="glass-card loading-card">
        <div
          className="glass-pill"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 14px',
            fontSize: '0.78rem',
            fontWeight: 700,
            marginBottom: '22px',
            color: 'var(--accent-primary)',
          }}
        >
          <span>PAGE 01 / {totalPageCount} • INITIALIZING</span>
        </div>

        <div className="logo-orbit-wrap" aria-hidden="true">
          <div className="logo-ring" />
          <div className="logo-ring-inner" />
          <div className="logo-core">
            <Sparkles size={34} />
          </div>
        </div>

        <h1 className="font-display" style={{ margin: '0 0 8px', fontSize: '2rem' }}>
          Aetheris Academy
        </h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.96rem' }}>
          Crafting your rare {totalPageCount}-page glassmorphic learning experience...
        </p>

        <div className="loading-bar-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="loading-bar-fill" style={{ width: `${progress}%` }} />
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.82rem',
            color: 'var(--text-muted)',
            marginBottom: '22px',
          }}
        >
          <span>Loading Light &amp; Night Studios</span>
          <span className="font-mono" style={{ fontWeight: 700 }}>
            {progress}%
          </span>
        </div>

        <button type="button" className="btn-primary" onClick={onComplete}>
          <span>Enter Studio</span>
          <ArrowRight size={17} />
        </button>
      </div>
    </section>
  );
};
