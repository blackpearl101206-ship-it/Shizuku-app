import React, { useMemo, useState } from 'react';
import { CheckCircle2, Film, PlusCircle, X } from 'lucide-react';
import { CourseInfo, CourseKey, CourseVideo } from '../types/app';
import { parseCourseVideoLink } from '../utils/courseVideo';
import { getYouTubeEmbedUrl } from '../utils/youtube';

interface OwnerVideoModalProps {
  isOpen: boolean;
  ownerMode: boolean;
  courses: CourseInfo[];
  defaultCourseId: CourseKey;
  onClose: () => void;
  onAddVideo: (courseId: CourseKey, video: CourseVideo) => Promise<boolean>;
}

export const OwnerVideoModal: React.FC<OwnerVideoModalProps> = ({
  isOpen,
  ownerMode,
  courses,
  defaultCourseId,
  onClose,
  onAddVideo,
}) => {
  const [targetCourseId, setTargetCourseId] = useState<CourseKey>(defaultCourseId);
  const [rawVideoInput, setRawVideoInput] = useState('');
  const [title, setTitle] = useState('');
  const [instructor, setInstructor] = useState('Course Owner');
  const [duration, setDuration] = useState('18:45');
  const [level, setLevel] = useState<'Beginner' | 'Intermediate' | 'Masterclass'>('Intermediate');
  const [summaryText, setSummaryText] = useState('');
  const [refAppName, setRefAppName] = useState('');
  const [refAppTagline, setRefAppTagline] = useState('');
  const [refAppStack, setRefAppStack] = useState('HTML, CSS, Modern Architecture');
  const [refAppDesc, setRefAppDesc] = useState('');
  const [refAppCode, setRefAppCode] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  React.useEffect(() => {
    setTargetCourseId(defaultCourseId);
    if (isOpen) {
      setError('');
    }
  }, [defaultCourseId, isOpen]);

  const parsedSource = useMemo(
    () => parseCourseVideoLink(rawVideoInput),
    [rawVideoInput]
  );

  if (!isOpen || !ownerMode) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerMode || isSubmitting) return;
    if (!parsedSource) {
      setError(
        'Please enter a valid YouTube URL / 11-char videoId, or a direct http(s) MP4/WebM/OGG URL.'
      );
      return;
    }
    if (!title.trim()) {
      setError('Please provide a video title.');
      return;
    }

    const letters = summaryText
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (letters.length === 0) {
      setError('Please provide a lesson summary for this video.');
      return;
    }

    const newVideo: CourseVideo = {
      id: `owner-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...parsedSource,
      title: title.trim(),
      instructor: instructor.trim() || 'Course Owner',
      duration: duration.trim() || 'Not specified',
      level,
      summaryLetters: letters,
      keyTakeaways: [
        'Owner-curated deep dive lesson',
        'Structured study summary & practical workflow',
        'Paired with a real-world reference application blueprint',
      ],
      referenceApp: {
        name: refAppName.trim() || `${title.trim()} Reference App`,
        tagline:
          refAppTagline.trim() || 'Hands-on companion app for this video lesson',
        stack: refAppStack
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description:
          refAppDesc.trim() ||
          'Apply the concepts from this owner-added video by building a modular starter application following the pattern below.',
        liveFeatures: [
          'Clean modular architecture',
          'Responsive & accessible structure',
          'Ready for local testing and extension',
        ],
        codeLanguage: targetCourseId === 'cpp' ? 'cpp' : targetCourseId === 'database' ? 'sql' : 'txt',
        codeSnippet:
          refAppCode.trim() ||
          `// Starter blueprint for ${title.trim()}\n// Source: ${parsedSource.videoId || parsedSource.videoUrl}\nconsole.log("Ready to build!");`,
      },
      isOwnerAdded: true,
      addedAt: new Date().toISOString(),
    };

    setIsSubmitting(true);
    try {
      const ok = await onAddVideo(targetCourseId, newVideo);
      if (!ok) {
        setError('Could not save this video to Supabase. Please check your connection and try again.');
        return;
      }
      setRawVideoInput('');
      setTitle('');
      setSummaryText('');
      setRefAppName('');
      setRefAppTagline('');
      setRefAppDesc('');
      setRefAppCode('');
      setError('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Owner Studio Add Video">
      <div className="glass-card modal-panel">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '18px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="brand-cube" style={{ width: 38, height: 38 }}>
              <Film size={18} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
                Owner Studio — Add New Video
              </h2>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Paste a YouTube watch, short, or embed URL and add its lesson summary
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn-glass"
            onClick={onClose}
            aria-label="Close modal"
            style={{ padding: '8px' }}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field-group">
            <label className="field-label" htmlFor="owner-course-select">
              Target Course Page
            </label>
            <select
              id="owner-course-select"
              className="glass-input no-icon"
              value={targetCourseId}
              onChange={(e) => setTargetCourseId(e.target.value as CourseKey)}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.isOwnerCreated ? 'Owner Course' : `Page ${c.pageNumber}`}: {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="owner-yt-url">
              YouTube URL or 11-Character Video ID *
            </label>
            <input
              id="owner-yt-url"
              type="text"
              className="glass-input no-icon"
              placeholder="https://youtube.com/watch?v=… or https://youtu.be/… or /embed/…"
              value={rawVideoInput}
              onChange={(e) => {
                setRawVideoInput(e.target.value);
                setError('');
              }}
            />
            {parsedSource ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.82rem',
                  color: 'var(--status-success)',
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 size={15} />
                <span>
                  {parsedSource.videoType === 'youtube' ? (
                    <>
                      Valid YouTube videoId: <code>{parsedSource.videoId}</code> →{' '}
                      <code>{getYouTubeEmbedUrl(parsedSource.videoId)}</code>
                    </>
                  ) : (
                    <>Valid direct video URL: <code>{parsedSource.videoUrl}</code></>
                  )}
                </span>
              </div>
            ) : rawVideoInput.trim() ? (
              <div style={{ fontSize: '0.82rem', color: 'var(--status-danger)' }}>
                Enter a valid YouTube URL/ID or direct http(s) MP4/WebM/OGG link.
              </div>
            ) : null}
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="owner-video-title">
              Video Title *
            </label>
            <input
              id="owner-video-title"
              type="text"
              className="glass-input no-icon"
              placeholder="e.g. Advanced Flexbox & Subgrid Deep Dive"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError('');
              }}
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '12px',
            }}
          >
            <div className="field-group">
              <label className="field-label" htmlFor="owner-instructor">
                Instructor
              </label>
              <input
                id="owner-instructor"
                type="text"
                className="glass-input no-icon"
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="owner-duration">
                Duration
              </label>
              <input
                id="owner-duration"
                type="text"
                className="glass-input no-icon"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="owner-level">
                Level
              </label>
              <select
                id="owner-level"
                className="glass-input no-icon"
                value={level}
                onChange={(e) =>
                  setLevel(
                    e.target.value as 'Beginner' | 'Intermediate' | 'Masterclass'
                  )
                }
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Masterclass">Masterclass</option>
              </select>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="owner-summary">
              Lesson Summary * (separate paragraphs with blank line)
            </label>
            <textarea
              id="owner-summary"
              className="glass-textarea"
              required
              placeholder="Dear Learner, in this lesson you will explore..."
              value={summaryText}
              onChange={(e) => setSummaryText(e.target.value)}
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '12px',
            }}
          >
            <div className="field-group">
              <label className="field-label" htmlFor="owner-ref-name">
                Reference Application Name
              </label>
              <input
                id="owner-ref-name"
                type="text"
                className="glass-input no-icon"
                placeholder="e.g. Glassmorphic Task Hub"
                value={refAppName}
                onChange={(e) => setRefAppName(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="owner-ref-stack">
                Reference App Stack (comma-separated)
              </label>
              <input
                id="owner-ref-stack"
                type="text"
                className="glass-input no-icon"
                value={refAppStack}
                onChange={(e) => setRefAppStack(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="owner-ref-desc">
              Reference Application Description
            </label>
            <textarea
              id="owner-ref-desc"
              className="glass-textarea"
              style={{ minHeight: '72px' }}
              placeholder="Explain what the reference application builds and demonstrates..."
              value={refAppDesc}
              onChange={(e) => setRefAppDesc(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="owner-ref-code">
              Reference Application Code Snippet (optional)
            </label>
            <textarea
              id="owner-ref-code"
              className="glass-textarea font-mono"
              style={{ minHeight: '80px', fontSize: '0.82rem' }}
              placeholder="// Paste starter snippet..."
              value={refAppCode}
              onChange={(e) => setRefAppCode(e.target.value)}
            />
          </div>

          {error && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '12px',
                background: 'rgba(214, 122, 135, 0.14)',
                color: 'var(--status-danger)',
                fontSize: '0.86rem',
                fontWeight: 600,
                marginBottom: '14px',
              }}
            >
              {error}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" className="btn-glass" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              <PlusCircle size={18} />
              <span>{isSubmitting ? 'Publishing...' : 'Publish Video to Course'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
