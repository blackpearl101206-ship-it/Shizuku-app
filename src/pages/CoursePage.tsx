import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Layers,
  Play,
  Plus,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { CourseCoverImage } from '../components/CourseCoverImage';
import { CourseInfo, CourseKey, PageId } from '../types/app';
import { LESSONS_PER_AD_TRIGGER } from '../utils/lessonAds';
import { getYouTubeEmbedUrl } from '../utils/youtube';

interface CoursePageProps {
  course: CourseInfo;
  totalPageCount: number;
  prevPage: PageId;
  nextPage: PageId;
  nextLabel: string;
  isCompleted: boolean;
  watchedLessonIds: string[];
  ownerMode: boolean;
  onToggleComplete: (courseId: CourseKey) => void;
  onLessonWatched: (courseId: CourseKey, lessonId: string) => void;
  onToggleLessonWatched: (courseId: CourseKey, lessonId: string) => void;
  onNavigate: (page: PageId) => void;
  onOpenAddVideo: () => void;
  onEditCourse: () => void;
  onDeleteOwnerVideo: (courseId: CourseKey, videoRecordId: string) => void;
}

interface CourseLessonCardProps {
  course: CourseInfo;
  video: CourseInfo['videos'][number];
  lessonNumber: number;
  isActivePlayer: boolean;
  isWatched: boolean;
  ownerMode: boolean;
  onActivatePlayer: (lessonId: string) => void;
  onLessonWatched: (courseId: CourseKey, lessonId: string) => void;
  onToggleLessonWatched: (courseId: CourseKey, lessonId: string) => void;
  onDeleteOwnerVideo: (courseId: CourseKey, videoRecordId: string) => void;
}

function getYouTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

const CourseLessonCard: React.FC<CourseLessonCardProps> = React.memo(({
  course,
  video,
  lessonNumber,
  isActivePlayer,
  isWatched,
  ownerMode,
  onActivatePlayer,
  onLessonWatched,
  onToggleLessonWatched,
  onDeleteOwnerVideo,
}) => {
  const [copied, setCopied] = useState(false);
  const [isFrameReady, setIsFrameReady] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const summaryRef = useRef<HTMLElement>(null);
  const youtubeFrameRef = useRef<HTMLIFrameElement>(null);

  const safeOrigin =
    typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)
      ? `&origin=${encodeURIComponent(window.location.origin)}`
      : '';
  const embedUrl = useMemo(() => {
    if (video.videoUrl || !video.videoId) return '';
    try {
      return `${getYouTubeEmbedUrl(video.videoId)}&enablejsapi=1${safeOrigin}`;
    } catch {
      return '';
    }
  }, [safeOrigin, video.videoId, video.videoUrl]);

  useEffect(() => {
    setIsFrameReady(false);
  }, [isActivePlayer, video.id]);

  useEffect(() => {
    setThumbFailed(false);
  }, [video.videoId]);

  const scrollToSummary = useCallback(() => {
    summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleVideoEnded = useCallback(() => {
    onLessonWatched(course.id, video.id);
    scrollToSummary();
  }, [course.id, onLessonWatched, scrollToSummary, video.id]);

  // Attach postMessage listener only for the single active YouTube iframe.
  useEffect(() => {
    if (!isActivePlayer || video.videoUrl || !embedUrl) return;

    const handlePlayerMessage = (event: MessageEvent) => {
      const frameWindow = youtubeFrameRef.current?.contentWindow;
      if (
        !frameWindow ||
        event.source !== frameWindow ||
        (event.origin !== 'https://www.youtube.com' &&
          event.origin !== 'https://www.youtube-nocookie.com')
      ) {
        return;
      }
      if (typeof event.data !== 'string') return;
      try {
        const message: { event?: string; info?: number } = JSON.parse(event.data);
        if (message.event === 'onStateChange' && message.info === 0) {
          handleVideoEnded();
        }
      } catch {
        return;
      }
    };

    window.addEventListener('message', handlePlayerMessage);
    return () => window.removeEventListener('message', handlePlayerMessage);
  }, [embedUrl, handleVideoEnded, isActivePlayer, video.id, video.videoUrl]);

  const handleYouTubeFrameLoad = (event: React.SyntheticEvent<HTMLIFrameElement>) => {
    setIsFrameReady(true);
    const player = event.currentTarget.contentWindow;
    const playerId = `course-video-player-${video.id}`;
    player?.postMessage(
      JSON.stringify({ event: 'listening', id: playerId }),
      'https://www.youtube.com'
    );
    player?.postMessage(
      JSON.stringify({
        event: 'command',
        func: 'addEventListener',
        args: ['onStateChange'],
        id: playerId,
      }),
      'https://www.youtube.com'
    );
  };

  const handleCopyCode = async () => {
    if (!video.referenceApp) return;
    try {
      await navigator.clipboard.writeText(video.referenceApp.codeSnippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const summaryParagraphs = [
    ...video.summaryLetters.map((paragraph) => paragraph.trim()).filter(Boolean),
    ...(video.lessonNotes?.trim() ? [video.lessonNotes.trim()] : []),
  ];

  return (
    <article
      id={`lesson-card-${video.id}`}
      className={`glass-card lesson-card${isActivePlayer ? ' is-active-lesson' : ''}`}
      aria-label={`Lesson ${lessonNumber}: ${video.title}`}
    >
      <header className="lesson-card-heading">
        <div>
          <span className="lesson-number">Lesson {lessonNumber}</span>
          <h2 className="font-display">{video.title}</h2>
        </div>
        <div className="lesson-card-actions">
          <button
            type="button"
            className={`btn-glass lesson-watched-btn${isWatched ? ' is-watched' : ''}`}
            onClick={() => onToggleLessonWatched(course.id, video.id)}
            aria-pressed={isWatched}
            title={isWatched ? 'Mark lesson as unwatched' : 'Mark lesson as watched'}
          >
            <CheckCircle2 size={15} />
            <span>{isWatched ? 'Watched' : 'Mark watched'}</span>
          </button>
          {ownerMode && (
            <button
              type="button"
              className="btn-glass lesson-delete-button"
              onClick={() => onDeleteOwnerVideo(course.id, video.id)}
              title={`Delete ${video.title}`}
              aria-label={`Delete ${video.title}`}
            >
              <Trash2 size={15} />
              <span>Delete lesson</span>
            </button>
          )}
        </div>
      </header>

      <div className="lesson-metadata">
        <span className="glass-pill"><User size={13} />{video.instructor}</span>
        <span className="glass-pill"><Clock size={13} />{video.duration}</span>
        <span className="glass-pill">{video.videoUrl ? 'Direct video' : 'YouTube video'}</span>
        {video.isOwnerAdded && <span className="glass-pill">Owner added</span>}
      </div>

      <div className="video-aspect-16-9 lesson-video">
        {isActivePlayer ? (
          video.videoUrl ? (
            <video
              key={video.id}
              src={video.videoUrl}
              controls
              playsInline
              preload="metadata"
              onLoadedData={() => setIsFrameReady(true)}
              onEnded={handleVideoEnded}
              aria-label={`Lesson ${lessonNumber}: ${video.title}`}
            />
          ) : embedUrl ? (
            <>
              {!isFrameReady && (
                <div className="video-skeleton" aria-hidden="true">
                  <div className="video-skeleton-shimmer" />
                  <span>Loading video player…</span>
                </div>
              )}
              <iframe
                key={video.id}
                ref={youtubeFrameRef}
                src={embedUrl}
                title={`Lesson ${lessonNumber}: ${video.title}`}
                loading="eager"
                onLoad={handleYouTubeFrameLoad}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </>
          ) : (
            <div className="video-skeleton">
              <span>Invalid video link for this lesson.</span>
            </div>
          )
        ) : (
          <button
            type="button"
            className="video-facade-button"
            onClick={() => onActivatePlayer(video.id)}
            aria-label={`Play Lesson ${lessonNumber}: ${video.title}`}
          >
            {!video.videoUrl && video.videoId && !thumbFailed ? (
              <img
                src={getYouTubeThumbnailUrl(video.videoId)}
                alt=""
                loading="lazy"
                decoding="async"
                className="video-facade-thumb"
                onError={() => setThumbFailed(true)}
              />
            ) : (
              <div className="video-facade-fallback" aria-hidden="true" />
            )}
            <span className="video-facade-overlay">
              <span className="video-facade-play">
                <Play size={22} fill="currentColor" />
              </span>
              <span className="video-facade-label">Tap to load Lesson {lessonNumber}</span>
            </span>
          </button>
        )}
      </div>

      <section
        ref={summaryRef}
        className="lesson-summary"
        aria-label={`Lesson summary: ${video.title}`}
      >
        <div className="lesson-summary-heading">
          <div
            className="brand-cube"
            style={{
              width: 36,
              height: 36,
              background: `linear-gradient(135deg, ${course.accentFrom}, ${course.accentTo})`,
            }}
          >
            <BookOpen size={17} />
          </div>
          <h3 className="font-display">Lesson summary</h3>
          <button type="button" className="btn-glass" onClick={scrollToSummary}>
            View summary
          </button>
        </div>

        <div className="letter-sheet">
          {summaryParagraphs.length > 0 ? (
            summaryParagraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
          ) : (
            <p className="lesson-summary-empty">No summary has been added for this lesson yet.</p>
          )}
        </div>

        {video.keyTakeaways.length > 0 && (
          <div className="lesson-takeaways">
            {video.keyTakeaways.map((item, index) => (
              <span className="glass-pill" key={index}>
                <Sparkles size={14} />
                {item}
              </span>
            ))}
          </div>
        )}
      </section>

      {video.referenceApp && (
        <section className="lesson-reference-app" aria-label={`Reference application: ${video.title}`}>
          <div className="lesson-reference-heading">
            <div className="brand-cube" style={{ width: 38, height: 38 }}>
              <Layers size={18} />
            </div>
            <div>
              <span>Reference Application</span>
              <h3 className="font-display">{video.referenceApp.name}</h3>
            </div>
            <div className="lesson-reference-stack">
              {video.referenceApp.stack.map((tech) => (
                <span className="glass-pill" key={tech}>{tech}</span>
              ))}
            </div>
          </div>

          <p className="lesson-reference-tagline">{video.referenceApp.tagline}</p>
          <p className="lesson-reference-description">{video.referenceApp.description}</p>

          <div className="lesson-reference-features">
            {video.referenceApp.liveFeatures.map((feature, index) => (
              <div className="lesson-reference-feature" key={index}>
                <CheckCircle2 size={16} />
                <span>{feature}</span>
              </div>
            ))}
          </div>

          <div className="code-block-shell">
            <div className="code-block-header">
              <span className="font-mono">
                reference-app.{video.referenceApp.codeLanguage}
              </span>
              <button
                type="button"
                className="code-copy-button"
                onClick={handleCopyCode}
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                <span>{copied ? 'Copied!' : 'Copy Code'}</span>
              </button>
            </div>
            <pre><code>{video.referenceApp.codeSnippet}</code></pre>
          </div>
        </section>
      )}
    </article>
  );
});

CourseLessonCard.displayName = 'CourseLessonCard';

export const CoursePage: React.FC<CoursePageProps> = ({
  course,
  totalPageCount,
  prevPage,
  nextPage,
  nextLabel,
  isCompleted,
  watchedLessonIds,
  ownerMode,
  onToggleComplete,
  onLessonWatched,
  onToggleLessonWatched,
  onNavigate,
  onOpenAddVideo,
  onEditCourse,
  onDeleteOwnerVideo,
}) => {
  // Only ONE heavy video/iframe player is mounted at a time so courses with
  // 15–50 lessons open instantaneously without freezing Android WebView.
  const [activeLessonId, setActiveLessonId] = useState<string>(
    () => course.videos[0]?.id ?? ''
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setActiveLessonId(course.videos[0]?.id ?? '');
  }, [course.id]);

  // If the currently active lesson is deleted, fall back to the first remaining lesson.
  useEffect(() => {
    if (course.videos.length === 0) {
      setActiveLessonId('');
      return;
    }
    if (!course.videos.some((video) => video.id === activeLessonId)) {
      setActiveLessonId(course.videos[0].id);
    }
  }, [activeLessonId, course.videos]);

  // Prefetch adjacent lesson thumbnails so switching feels instant.
  useEffect(() => {
    if (course.videos.length < 2) return;
    const currentIndex = course.videos.findIndex((video) => video.id === activeLessonId);
    const neighborIndexes = [currentIndex - 1, currentIndex + 1, currentIndex + 2];
    for (const idx of neighborIndexes) {
      const neighbor = course.videos[idx];
      if (neighbor && !neighbor.videoUrl && neighbor.videoId) {
        const img = new Image();
        img.src = getYouTubeThumbnailUrl(neighbor.videoId);
      }
    }
  }, [activeLessonId, course.videos]);

  const handleActivateLesson = useCallback((lessonId: string, scrollIntoView = false) => {
    setActiveLessonId(lessonId);
    if (scrollIntoView) {
      window.requestAnimationFrame(() => {
        document
          .getElementById(`lesson-card-${lessonId}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, []);

  const courseSummary = course.description?.trim() ?? '';
  const lessonSummaries = useMemo(
    () =>
      course.videos
        .map((video) => ({
          id: video.id,
          title: video.title,
          paragraphs: [
            ...video.summaryLetters.map((paragraph) => paragraph.trim()).filter(Boolean),
            ...(video.lessonNotes?.trim() ? [video.lessonNotes.trim()] : []),
          ],
        }))
        .filter((lesson) => lesson.paragraphs.length > 0),
    [course.videos]
  );

  const watchedSet = useMemo(() => new Set(watchedLessonIds), [watchedLessonIds]);
  const validWatchedCount = useMemo(
    () => course.videos.filter((video) => watchedSet.has(video.id)).length,
    [course.videos, watchedSet]
  );
  const progressToNextAd = validWatchedCount % LESSONS_PER_AD_TRIGGER;

  return (
    <article aria-label={`Page ${course.pageNumber}: ${course.title}`}>
      {/* Course Header Card */}
      <div
        className="glass-card"
        style={{
          padding: '28px 30px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '18px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
            <span
              className="glass-pill"
              style={{
                padding: '5px 13px',
                fontSize: '0.76rem',
                fontWeight: 700,
                color: 'var(--accent-primary)',
              }}
            >
              PAGE {String(course.pageNumber).padStart(2, '0')} / {totalPageCount}
            </span>
            <span
              style={{
                padding: '5px 12px',
                borderRadius: '999px',
                fontSize: '0.76rem',
                fontWeight: 700,
                color: '#edf0f2',
                background: `linear-gradient(135deg, ${course.accentFrom}, ${course.accentTo})`,
              }}
            >
              {course.badge}
            </span>
          </div>

          <h1
            className="font-display"
            style={{ margin: '0 0 6px', fontSize: 'clamp(1.7rem, 3vw, 2.3rem)' }}
          >
            {course.title}
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>{course.subtitle}</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-glass"
            onClick={() => onNavigate('selection')}
          >
            <ArrowLeft size={16} />
            <span>All Courses</span>
          </button>

          <button
            type="button"
            className={isCompleted ? 'btn-glass' : 'btn-primary'}
            onClick={() => onToggleComplete(course.id)}
            style={
              isCompleted
                ? {
                    borderColor: 'var(--status-success)',
                    color: 'var(--status-success)',
                  }
                : undefined
            }
          >
            <CheckCircle2 size={17} />
            <span>{isCompleted ? 'Completed' : 'Mark Complete'}</span>
          </button>

          {ownerMode && (
            <button type="button" className="btn-glass" onClick={onEditCourse}>
              <BookOpen size={16} />
              <span>Edit Course</span>
            </button>
          )}

          {ownerMode && (
            <button
              type="button"
              className="btn-primary"
              onClick={onOpenAddVideo}
            >
              <Plus size={17} />
              <span>Add Video</span>
            </button>
          )}
        </div>
      </div>

      {(course.coverImage ||
        course.description ||
        course.category ||
        course.level ||
        course.duration ||
        course.tags?.length) && (
        <section className="glass-card course-details-card" aria-label="Course details">
          {course.coverImage && (
            <CourseCoverImage
              src={course.coverImage}
              alt={`${course.title} cover`}
              className="course-page-cover"
              fallbackClassName="course-cover-fallback course-page-cover-fallback"
            />
          )}
          {course.description && <p className="course-detail-description">{course.description}</p>}
          {(course.category || course.level || course.duration) && (
            <div className="course-card-meta">
              {[course.category, course.level, course.duration]
                .filter(Boolean)
                .map((item) => <span key={item}>{item}</span>)}
            </div>
          )}
          {course.tags && course.tags.length > 0 && (
            <div className="course-card-tags">
              {course.tags.map((tag) => <span className="glass-pill" key={tag}>{tag}</span>)}
            </div>
          )}
        </section>
      )}

      {course.videos.length > 0 && (
        <nav className="glass-card lesson-nav-strip" aria-label="Jump to lesson">
          <span className="lesson-nav-label">
            Lessons ({validWatchedCount}/{course.videos.length} watched
            {course.videos.length >= LESSONS_PER_AD_TRIGGER
              ? ` • ${progressToNextAd}/${LESSONS_PER_AD_TRIGGER}`
              : ''}
            )
          </span>
          <div className="lesson-nav-pills">
            {course.videos.map((video, index) => {
              const isCurrent = video.id === activeLessonId;
              const isWatched = watchedSet.has(video.id);
              return (
                <button
                  key={video.id}
                  type="button"
                  className={`lesson-nav-pill${isCurrent ? ' is-active' : ''}${isWatched ? ' is-watched' : ''}`}
                  onClick={() => handleActivateLesson(video.id, true)}
                  aria-current={isCurrent ? 'true' : undefined}
                  title={`${video.title}${isWatched ? ' (Watched)' : ''}`}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {course.videos.length > 0 ? (
        <div className="lesson-card-list">
          {course.videos.map((video, index) => (
            <CourseLessonCard
              key={video.id}
              course={course}
              video={video}
              lessonNumber={index + 1}
              isActivePlayer={video.id === activeLessonId}
              isWatched={watchedSet.has(video.id)}
              ownerMode={ownerMode}
              onActivatePlayer={handleActivateLesson}
              onLessonWatched={onLessonWatched}
              onToggleLessonWatched={onToggleLessonWatched}
              onDeleteOwnerVideo={onDeleteOwnerVideo}
            />
          ))}
          {ownerMode && (
            <button
              type="button"
              className="btn-glass lesson-add-button"
              onClick={onOpenAddVideo}
            >
              <Plus size={16} />
              <span>Add More Videos</span>
            </button>
          )}
        </div>
      ) : (
        <section className="glass-card section-card" aria-label="Video lessons">
          <h2 className="font-display" style={{ marginTop: 0 }}>No video lessons yet</h2>
          <p style={{ color: 'var(--text-secondary)' }}>
            {ownerMode
              ? 'Add a YouTube or direct video lesson and its summary to this course.'
              : 'There are currently no video lessons in this course.'}
          </p>
          {ownerMode && (
            <button type="button" className="btn-primary" onClick={onOpenAddVideo}>
              <Plus size={17} />
              <span>Add Video</span>
            </button>
          )}
        </section>
      )}

      <section className="glass-card section-card course-summary-card" aria-label="Course Summary">
        <h2 className="font-display">Course Summary</h2>
        <div className="letter-sheet course-summary-content">
          {courseSummary ? (
            courseSummary.split(/\n\s*\n/).map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))
          ) : lessonSummaries.length > 0 ? (
            lessonSummaries.map((lesson) => (
              <div className="course-summary-lesson" key={lesson.id}>
                <h3>{lesson.title}</h3>
                {lesson.paragraphs.map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
              </div>
            ))
          ) : (
            <p className="course-summary-unavailable">
              A course summary has not been added yet.
            </p>
          )}
        </div>
      </section>

      {course.conclusionNotes && (
        <section className="glass-card section-card course-conclusion-notes" aria-label="Course conclusion">
          <h2 className="font-display">Course Wrap-up</h2>
          <div className="letter-sheet">
            {course.conclusionNotes.split(/\n\s*\n/).map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </section>
      )}

      {/* Bottom Sequential Page Navigation */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '14px',
          marginTop: '24px',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          className="btn-glass"
          onClick={() => onNavigate(prevPage)}
        >
          <ArrowLeft size={17} />
          <span>Previous Page</span>
        </button>

        <button
          type="button"
          className="btn-primary"
          onClick={() => onNavigate(nextPage)}
        >
          <span>{nextLabel}</span>
          <ArrowRight size={17} />
        </button>
      </div>
    </article>
  );
};
