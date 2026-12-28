import React from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  FileCode,
  Layers,
  Palette,
  PlayCircle,
  Plus,
  Terminal,
  Lock,
} from 'lucide-react';
import { CourseCoverImage } from '../components/CourseCoverImage';
import { CourseInfo, CourseKey, PageId, RegisteredUser } from '../types/app';

interface SelectionPageProps {
  user: RegisteredUser;
  courses: CourseInfo[];
  totalPageCount: number;
  completedCourses: CourseKey[];
  ownerMode: boolean;
  onSelectCourse: (courseId: CourseKey) => void;
  onNavigate: (page: PageId) => void;
  onOpenAddVideo: () => void;
  onOpenCourseBuilder: () => void;
  subscriptionExpiresAt: string | null;
  accessNow: number;
}

function getCourseIcon(iconKey: string) {
  switch (iconKey) {
    case 'html':
      return <FileCode size={25} />;
    case 'css':
      return <Palette size={25} />;
    case 'javascript':
      return <Code2 size={25} />;
    case 'java':
      return <Layers size={25} />;
    case 'phyton':
      return <Terminal size={25} />;
    case 'cpp':
      return <Cpu size={25} />;
    case 'database':
      return <Database size={25} />;
    default:
      return <Code2 size={25} />;
  }
}

export const SelectionPage: React.FC<SelectionPageProps> = ({
  user,
  courses,
  totalPageCount,
  completedCourses,
  ownerMode,
  onSelectCourse,
  onNavigate,
  onOpenAddVideo,
  onOpenCourseBuilder,
  subscriptionExpiresAt,
  accessNow,
}) => {
  const completionPct =
    courses.length > 0
      ? Math.round((completedCourses.length / courses.length) * 100)
      : 0;
  const freeCourseIds = React.useMemo(
    () => new Set(['html', 'css', 'javascript']),
    []
  );
  const expiresAt = subscriptionExpiresAt ? new Date(subscriptionExpiresAt).getTime() : 0;
  const active = expiresAt > accessNow;
  const remaining = Math.max(0, expiresAt - accessNow);
  const countdown = active
    ? (() => {
        const totalMinutes = Math.floor(remaining / 60_000);
        const days = Math.floor(totalMinutes / 1440);
        const hours = Math.floor((totalMinutes % 1440) / 60);
        const minutes = totalMinutes % 60;
        return `${days}d ${hours}h ${minutes}m`;
      })()
    : 'Expired';

  return (
    <section aria-label="Page 3 Course Selection">
      {/* Hero Banner */}
      <div
        className="glass-card"
        style={{
          padding: '32px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '22px',
        }}
      >
        <div style={{ maxWidth: '640px' }}>
          <div
            className="glass-pill"
            style={{
              display: 'inline-flex',
              padding: '5px 14px',
              fontSize: '0.76rem',
              fontWeight: 700,
              color: 'var(--accent-primary)',
              marginBottom: '12px',
            }}
          >
            PAGE 03 / {totalPageCount} • COURSE SELECTION STUDIO
          </div>

          <h1
            className="font-display"
            style={{ margin: '0 0 10px', fontSize: 'clamp(1.65rem, 3vw, 2.35rem)' }}
          >
            Welcome, {user.displayName} — Choose Your Track
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Explore the curated engineering tracks and any owner-created courses below.
            Each course includes structured lessons and lesson-specific summaries.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            minWidth: '240px',
          }}
        >
          <div
            style={{
              padding: '14px 18px',
              borderRadius: '18px',
              background: 'var(--bg-glass-subtle)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.84rem',
                fontWeight: 600,
                marginBottom: '8px',
              }}
            >
              <span>Journey Progress</span>
              <span>
                {completedCourses.length} / {courses.length} ({completionPct}%)
              </span>
            </div>
            <div className="loading-bar-track" style={{ margin: 0, height: 8 }}>
              <div
                className="loading-bar-fill"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {ownerMode && (
              <>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={onOpenCourseBuilder}
                  style={{ flex: 1 }}
                >
                  <Plus size={17} />
                  <span>Add / Create Full Course</span>
                </button>
                <button
                  type="button"
                  className="btn-glass"
                  onClick={onOpenAddVideo}
                  style={{ flex: 1 }}
                >
                  <Plus size={17} />
                  <span>Add Video</span>
                </button>
              </>
            )}
            <button
              type="button"
              className="btn-glass"
              onClick={() => onNavigate('conclusion')}
              style={{ flex: 1 }}
            >
              <Award size={17} />
              <span>Page {totalPageCount}: Finish</span>
            </button>
          </div>
        </div>
      </div>

      <div className="glass-card" style={{ marginBottom: 18, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ color: 'var(--text-secondary)' }}>
          HTML, CSS, and JavaScript are free for every learner.
        </span>
        <strong style={{ color: active ? 'var(--status-success)' : 'var(--status-warning)' }}>
          {active ? `Subscription: ${countdown} remaining` : 'Premium courses locked'}
        </strong>
      </div>

      {/* Course Boxes */}
      <div className="course-grid">
        {courses.map((course) => {
          const isDone = completedCourses.includes(course.id);
          const isFree = freeCourseIds.has(course.id);
          const isLocked = !isFree && !active && !ownerMode;
          return (
            <button
              key={course.id}
              type="button"
              className="glass-card glass-card-interactive course-box"
              onClick={() => onSelectCourse(course.id)}
              style={{
                borderColor: isDone ? 'var(--status-success)' : undefined,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: -40,
                  right: -40,
                  width: 130,
                  height: 130,
                  borderRadius: '999px',
                  background: course.glowColor,
                  filter: 'blur(26px)',
                  pointerEvents: 'none',
                }}
              />

              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                {course.coverImage ? (
                  <div className="course-card-cover">
                    <CourseCoverImage
                      src={course.coverImage}
                      alt={`${course.title} cover`}
                      className="course-card-cover-image"
                      fallbackClassName="course-cover-fallback course-card-cover-fallback"
                    />
                  </div>
                ) : (
                  <div
                    className="course-icon-badge"
                    style={{
                      background: `linear-gradient(135deg, ${course.accentFrom}, ${course.accentTo})`,
                    }}
                  >
                    {getCourseIcon(course.iconKey)}
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {isLocked && (
                    <span className="glass-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--status-warning)' }}>
                      <Lock size={13} /> Locked
                    </span>
                  )}
                  {isDone && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 10px',
                        borderRadius: '999px',
                        background: 'rgba(16, 185, 129, 0.16)',
                        color: 'var(--status-success)',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                      }}
                    >
                      <CheckCircle2 size={13} />
                      Done
                    </span>
                  )}
                  <span
                    className="glass-pill"
                    style={{
                      padding: '4px 10px',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Page {String(course.pageNumber).padStart(2, '0')}
                  </span>
                </div>
              </div>

              <div>
                <h2
                  className="font-display"
                  style={{ margin: '0 0 6px', fontSize: '1.35rem', color: 'var(--text-primary)' }}
                >
                  {course.title}
                </h2>
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.9rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.5,
                  }}
                >
                  {course.subtitle}
                </p>
                {(course.category || course.level || course.duration) && (
                  <div className="course-card-meta">
                    {[course.category, course.level, course.duration]
                      .filter(Boolean)
                      .map((item) => <span key={item}>{item}</span>)}
                  </div>
                )}
                {course.description && (
                  <p className="course-card-description">{course.description}</p>
                )}
                {course.tags && course.tags.length > 0 && (
                  <div className="course-card-tags">
                    {course.tags.slice(0, 4).map((tag) => (
                      <span className="glass-pill" key={tag}>{tag}</span>
                    ))}
                  </div>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: '12px',
                  borderTop: '1px solid var(--border-subtle)',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <PlayCircle size={16} />
                  {course.videos.length}{' '}
                  {course.videos.length === 1 ? 'Video Lesson' : 'Video Lessons'}
                </span>
                <span
                  className="course-open-action"
                >
                  {isLocked ? 'Locked' : 'Open'} {isLocked ? <Lock size={15} /> : <ArrowRight size={15} />}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
