import React from 'react';
import { Award, Heart, LayoutGrid, RotateCcw, Sparkles } from 'lucide-react';
import { CourseInfo, CourseKey, PageId, RegisteredUser } from '../types/app';

interface ConclusionPageProps {
  user: RegisteredUser;
  courses: CourseInfo[];
  totalPageCount: number;
  completedCourses: CourseKey[];
  onNavigate: (page: PageId) => void;
  onReplayIntro: () => void;
}

export const ConclusionPage: React.FC<ConclusionPageProps> = ({
  user,
  courses,
  totalPageCount,
  completedCourses,
  onNavigate,
  onReplayIntro,
}) => {
  const totalVideos = courses.reduce((sum, c) => sum + c.videos.length, 0);

  return (
    <section aria-label={`Page ${totalPageCount} Conclusion`}>
      <div className="glass-card conclusion-card">
        <div
          className="glass-pill"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 14px',
            fontSize: '0.76rem',
            fontWeight: 700,
            color: 'var(--accent-primary)',
            marginBottom: '22px',
          }}
        >
          <Sparkles size={14} />
          <span>PAGE {totalPageCount} / {totalPageCount} • CONCLUSION</span>
        </div>

        {/* Short Looping MP4 Video */}
        <div className="sticker-frame">
          <video
            src="/thank-you-sticker.mp4"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            aria-label="Animated Thank You celebration video"
          />
        </div>

        <h1
          className="font-display"
          style={{
            margin: '0 0 12px',
            fontSize: 'clamp(2rem, 4vw, 2.8rem)',
            background: 'var(--accent-gradient)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          Thank You, {user.displayName}!
        </h1>

        <p
          style={{
            margin: '0 auto 26px',
            maxWidth: '560px',
            color: 'var(--text-secondary)',
            fontSize: '1.04rem',
            lineHeight: 1.7,
          }}
        >
          Thank you for exploring <strong>Aetheris Academy</strong> with{' '}
          <span className="font-mono" style={{ fontSize: '0.92rem' }}>
            {user.gmail}
          </span>
          . Keep building rare, thoughtful applications across Web, OOP, Systems,
          and Databases!
        </p>

        {/* Summary Stats */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: '14px',
            marginBottom: '28px',
          }}
        >
          <div
            style={{
              padding: '16px',
              borderRadius: '18px',
              background: 'var(--bg-glass-subtle)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>
              {courses.length}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Total Courses
            </div>
          </div>

          <div
            style={{
              padding: '16px',
              borderRadius: '18px',
              background: 'var(--bg-glass-subtle)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>
              {completedCourses.length} / {courses.length}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Courses Completed
            </div>
          </div>

          <div
            style={{
              padding: '16px',
              borderRadius: '18px',
              background: 'var(--bg-glass-subtle)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{totalVideos}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Studio Video Lessons
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            className="btn-primary"
            onClick={() => onNavigate('selection')}
          >
            <LayoutGrid size={17} />
            <span>Back to Course Selection</span>
          </button>

          <button
            type="button"
            className="btn-glass"
            onClick={onReplayIntro}
          >
            <RotateCcw size={17} />
            <span>Replay Page 1 Animation</span>
          </button>
        </div>

        <div
          style={{
            marginTop: '24px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.84rem',
            color: 'var(--text-muted)',
          }}
        >
          <Award size={15} style={{ color: 'var(--accent-primary)' }} />
          <span>Crafted with</span>
          <Heart size={14} style={{ color: '#f43f5e' }} />
          <span>in Aetheris Academy</span>
        </div>
      </div>
    </section>
  );
};
