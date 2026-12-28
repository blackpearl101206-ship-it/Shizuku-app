import React, { useEffect, useState } from 'react';
import { BookOpen, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { CourseInfo, CourseKey, CourseVideo } from '../types/app';
import { getSafeCourseImageSource, parseCourseVideoLink } from '../utils/courseVideo';
import { CourseCoverImage } from './CourseCoverImage';

interface OwnerCourseBuilderModalProps {
  isOpen: boolean;
  ownerMode: boolean;
  course: CourseInfo | null;
  onClose: () => void;
  onSave: (course: CourseInfo) => Promise<boolean>;
  onDeleteCourse: (course: CourseInfo) => Promise<boolean>;
}

interface LessonDraft {
  id: string;
  title: string;
  videoLink: string;
  duration: string;
  summary: string;
  notes: string;
  existingVideo?: CourseVideo;
}

const MAX_COVER_SIZE = 2 * 1024 * 1024;
const DEFAULT_ACCENT_FROM = '#4f46e5';
const DEFAULT_ACCENT_TO = '#06b6d4';

function createLessonDraft(video: CourseVideo): LessonDraft {
  return {
    id: video.id,
    title: video.title,
    videoLink:
      video.videoUrl ??
      (video.videoId ? `https://www.youtube.com/watch?v=${video.videoId}` : ''),
    duration: video.duration,
    summary: video.summaryLetters.join('\n\n'),
    notes: video.lessonNotes ?? '',
    existingVideo: video,
  };
}

function createLessonId(): string {
  return `lesson-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const OwnerCourseBuilderModal: React.FC<OwnerCourseBuilderModalProps> = ({
  isOpen,
  ownerMode,
  course,
  onClose,
  onSave,
  onDeleteCourse,
}) => {
  const [courseId, setCourseId] = useState<CourseKey>('owner-course-pending');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [level, setLevel] = useState('');
  const [duration, setDuration] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [conclusionNotes, setConclusionNotes] = useState('');
  const [lessons, setLessons] = useState<LessonDraft[]>([]);
  const [error, setError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCourseId(
      course?.id ??
        (`owner-course-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` as CourseKey)
    );
    setTitle(course?.title ?? '');
    setSubtitle(course?.subtitle ?? '');
    setDescription(course?.description ?? '');
    setCategory(course?.category ?? '');
    setLevel(course?.level ?? '');
    setDuration(course?.duration ?? '');
    setTagsText(course?.tags?.join(', ') ?? '');
    setCoverImage(course?.coverImage ?? '');
    setConclusionNotes(course?.conclusionNotes ?? '');
    setLessons(course?.videos.map(createLessonDraft) ?? []);
    setError('');
    setSavedMessage('');
  }, [course?.id, isOpen]);

  if (!isOpen || !ownerMode) return null;

  const updateLesson = (
    lessonId: string,
    field: keyof Omit<LessonDraft, 'id' | 'existingVideo'>,
    value: string
  ) => {
    setLessons((previous) =>
      previous.map((lesson) =>
        lesson.id === lessonId ? { ...lesson, [field]: value } : lesson
      )
    );
    setError('');
    setSavedMessage('');
  };

  const handleCoverUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Choose a valid image file for the course cover.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_COVER_SIZE) {
      setError('Choose a cover image smaller than 2 MB.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string' || !getSafeCourseImageSource(reader.result)) {
        setError('The selected file could not be read as a supported image.');
        return;
      }
      setCoverImage(reader.result);
      setError('');
      setSavedMessage('');
    };
    reader.onerror = () => setError('The selected cover image could not be read.');
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ownerMode) return;
    if (!title.trim()) {
      setError('Enter a course title before saving.');
      return;
    }
    if (coverImage.trim() && !getSafeCourseImageSource(coverImage)) {
      setError('Use an image URL beginning with http:// or https://, or upload an image file.');
      return;
    }
    if (lessons.length === 0 && !course) {
      setError('Add at least one lesson with a title, valid video link, and summary.');
      return;
    }

    const invalidIndex = lessons.findIndex(
      (lesson) =>
        !lesson.title.trim() ||
        !parseCourseVideoLink(lesson.videoLink) ||
        !lesson.summary.trim()
    );
    if (invalidIndex !== -1) {
      const bad = lessons[invalidIndex];
      const missing: string[] = [];
      if (!bad.title.trim()) missing.push('title');
      if (!parseCourseVideoLink(bad.videoLink)) missing.push('valid YouTube or MP4/WebM/OGG video link');
      if (!bad.summary.trim()) missing.push('summary');
      setError(
        `Lesson ${invalidIndex + 1} is missing a ${missing.join(', ')}.`
      );
      return;
    }

    const seenLessonIds = new Set<string>();
    const videos: CourseVideo[] = lessons.map((lesson) => {
      const source = parseCourseVideoLink(lesson.videoLink)!;
      const original = lesson.existingVideo;
      let uniqueId = lesson.id;
      let suffix = 2;
      while (seenLessonIds.has(uniqueId)) {
        uniqueId = `${lesson.id}-${suffix++}`;
      }
      seenLessonIds.add(uniqueId);
      return {
        ...original,
        id: uniqueId,
        ...source,
        title: lesson.title.trim(),
        instructor: original?.instructor?.trim() || 'Course Owner',
        duration: lesson.duration.trim() || original?.duration || 'Not specified',
        level: original?.level ?? 'Intermediate',
        summaryLetters: lesson.summary
          .split(/\n\s*\n/)
          .map((paragraph) => paragraph.trim())
          .filter(Boolean),
        lessonNotes: lesson.notes.trim() || undefined,
        keyTakeaways: original?.keyTakeaways ?? [],
        referenceApp: original?.referenceApp,
        isOwnerAdded: original?.isOwnerAdded ?? true,
        addedAt: original?.addedAt ?? new Date().toISOString(),
      };
    });

    const savedCourse: CourseInfo = {
      id: courseId,
      pageNumber: course?.pageNumber ?? 0,
      title: title.trim(),
      subtitle: subtitle.trim() || 'Owner-curated learning course',
      badge:
        category.trim() || level.trim()
          ? [category.trim(), level.trim()].filter(Boolean).join(' • ')
          : course?.badge ?? 'Owner Course',
      accentFrom: course?.accentFrom ?? DEFAULT_ACCENT_FROM,
      accentTo: course?.accentTo ?? DEFAULT_ACCENT_TO,
      glowColor: course?.glowColor ?? 'rgba(99, 102, 241, 0.24)',
      iconKey: course?.iconKey ?? 'owner-course',
      videos,
      description: description.trim(),
      category: category.trim(),
      level: level.trim(),
      duration: duration.trim(),
      tags: tagsText
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      coverImage: coverImage.trim() || undefined,
      conclusionNotes: conclusionNotes.trim(),
      isOwnerCreated: course?.isOwnerCreated ?? true,
    };

    setIsSaving(true);
    try {
      if (!(await onSave(savedCourse))) {
        setError('Could not save this course. Check browser storage and try again.');
        setSavedMessage('');
        return;
      }
      setError('');
      setSavedMessage('Course saved. It is now available in course selection.');
    } catch (saveError) {
      console.error('Course save failed.', saveError);
      setError('Could not save this course. Check the browser console for details.');
      setSavedMessage('');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Owner full course builder">
      <div className="glass-card modal-panel owner-course-panel">
        <div className="owner-course-heading">
          <div className="owner-ads-title">
            <div className="brand-cube" style={{ width: 40, height: 40 }}>
              <BookOpen size={19} />
            </div>
            <div>
              <h2>{course ? 'Edit Full Course' : 'Create Full Course'}</h2>
              <p>Build course details and organize its lessons in one place.</p>
            </div>
          </div>
          <button type="button" className="btn-glass" onClick={onClose} aria-label="Close course builder" style={{ padding: 8 }}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <section className="course-builder-section">
            <h3>Basic information</h3>
            <div className="field-group">
              <label className="field-label" htmlFor="owner-course-title">Course title *</label>
              <input
                id="owner-course-title"
                className="glass-input no-icon"
                value={title}
                maxLength={100}
                onChange={(event) => {
                  setTitle(event.target.value);
                  setError('');
                  setSavedMessage('');
                }}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="owner-course-subtitle">Subtitle / tagline</label>
              <input
                id="owner-course-subtitle"
                className="glass-input no-icon"
                value={subtitle}
                onChange={(event) => {
                  setSubtitle(event.target.value);
                  setSavedMessage('');
                }}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="owner-course-description">Detailed description</label>
              <textarea
                id="owner-course-description"
                className="glass-textarea"
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value);
                  setSavedMessage('');
                }}
              />
            </div>
            <div className="course-builder-fields">
              <div className="field-group">
                <label className="field-label" htmlFor="owner-course-category">Category</label>
                <input id="owner-course-category" className="glass-input no-icon" value={category} onChange={(event) => { setCategory(event.target.value); setSavedMessage(''); }} />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="owner-course-level">Level</label>
                <input id="owner-course-level" className="glass-input no-icon" placeholder="Beginner, Intermediate..." value={level} onChange={(event) => { setLevel(event.target.value); setSavedMessage(''); }} />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="owner-course-duration">Estimated duration</label>
                <input id="owner-course-duration" className="glass-input no-icon" placeholder="e.g. 6 hours" value={duration} onChange={(event) => { setDuration(event.target.value); setSavedMessage(''); }} />
              </div>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="owner-course-tags">Tags (comma-separated)</label>
              <input id="owner-course-tags" className="glass-input no-icon" value={tagsText} onChange={(event) => { setTagsText(event.target.value); setSavedMessage(''); }} />
            </div>
          </section>

          <section className="course-builder-section">
            <h3>Course cover</h3>
            <div className="field-group">
              <label className="field-label" htmlFor="owner-course-cover-file">Upload cover image</label>
              <input id="owner-course-cover-file" type="file" accept="image/*" className="glass-input no-icon ad-file-input" onChange={handleCoverUpload} />
              <span className="ad-form-hint">Image files up to 2 MB are cached offline and synced to Supabase.</span>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="owner-course-cover-url">Or use an image URL</label>
              <input
                id="owner-course-cover-url"
                type="text"
                inputMode="url"
                className="glass-input no-icon"
                placeholder="https://example.com/course-cover.jpg"
                value={coverImage.startsWith('data:image/') ? '' : coverImage}
                onChange={(event) => {
                  setCoverImage(event.target.value);
                  setError('');
                  setSavedMessage('');
                }}
              />
            </div>
            <div className="course-cover-preview">
              <CourseCoverImage src={coverImage} alt="Course cover preview" className="course-cover-preview-image" fallbackClassName="course-cover-fallback" />
            </div>
          </section>

          <section className="course-builder-section">
            <div className="course-builder-section-heading">
              <div>
                <h3>Lessons and videos</h3>
                <p>Each lesson gets its own playable source and end-of-lesson summary.</p>
              </div>
              <button
                type="button"
                className="btn-glass"
                onClick={() => {
                  setLessons((previous) => [
                    ...previous,
                    { id: createLessonId(), title: '', videoLink: '', duration: '', summary: '', notes: '' },
                  ]);
                  setError('');
                  setSavedMessage('');
                }}
              >
                <Plus size={16} />
                <span>Add Lesson</span>
              </button>
            </div>

            {lessons.length === 0 && <p className="ad-form-hint">Add your first lesson to get started.</p>}
            <div className="course-lesson-drafts">
              {lessons.map((lesson, index) => {
                const source = parseCourseVideoLink(lesson.videoLink);
                return (
                  <article className="course-lesson-draft" key={lesson.id}>
                    <div className="course-lesson-heading">
                      <h4>Lesson {index + 1}</h4>
                      <button
                        type="button"
                        className="btn-glass owner-ad-delete"
                        aria-label={`Delete lesson ${index + 1}`}
                        title="Delete lesson"
                        onClick={() => {
                          setLessons((previous) => previous.filter((item) => item.id !== lesson.id));
                          setError('');
                          setSavedMessage('');
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div className="field-group">
                      <label className="field-label" htmlFor={`lesson-title-${lesson.id}`}>Lesson title *</label>
                      <input id={`lesson-title-${lesson.id}`} className="glass-input no-icon" value={lesson.title} onChange={(event) => updateLesson(lesson.id, 'title', event.target.value)} />
                    </div>
                    <div className="field-group">
                      <label className="field-label" htmlFor={`lesson-link-${lesson.id}`}>YouTube or direct video URL *</label>
                      <input
                        id={`lesson-link-${lesson.id}`}
                        type="text"
                        inputMode="url"
                        className="glass-input no-icon"
                        placeholder="https://youtu.be/... or https://example.com/lesson.mp4"
                        value={lesson.videoLink}
                        onChange={(event) => updateLesson(lesson.id, 'videoLink', event.target.value)}
                      />
                      {lesson.videoLink.trim() && (
                        <span className={source ? 'course-video-valid' : 'ad-form-hint'}>
                          {source
                            ? source.videoType === 'youtube'
                              ? 'Valid YouTube video link'
                              : 'Valid direct video link'
                            : 'Use a YouTube URL or an http(s) MP4, WebM, or OGG URL.'}
                        </span>
                      )}
                    </div>
                    <div className="field-group">
                      <label className="field-label" htmlFor={`lesson-duration-${lesson.id}`}>Duration (optional)</label>
                      <input id={`lesson-duration-${lesson.id}`} className="glass-input no-icon" value={lesson.duration} onChange={(event) => updateLesson(lesson.id, 'duration', event.target.value)} />
                    </div>
                    <div className="field-group">
                      <label className="field-label" htmlFor={`lesson-summary-${lesson.id}`}>Lesson summary *</label>
                      <textarea
                        id={`lesson-summary-${lesson.id}`}
                        className="glass-textarea"
                        placeholder="Write the summary shown for this lesson..."
                        value={lesson.summary}
                        onChange={(event) => updateLesson(lesson.id, 'summary', event.target.value)}
                      />
                    </div>
                    <div className="field-group">
                      <label className="field-label" htmlFor={`lesson-notes-${lesson.id}`}>Extra notes (optional)</label>
                      <textarea id={`lesson-notes-${lesson.id}`} className="glass-textarea" value={lesson.notes} onChange={(event) => updateLesson(lesson.id, 'notes', event.target.value)} />
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="course-builder-section">
            <h3>Course conclusion</h3>
            <div className="field-group">
              <label className="field-label" htmlFor="owner-course-conclusion">Optional wrap-up notes</label>
              <textarea id="owner-course-conclusion" className="glass-textarea" value={conclusionNotes} onChange={(event) => { setConclusionNotes(event.target.value); setSavedMessage(''); }} />
            </div>
          </section>

          {error && <p className="ad-form-error" role="alert">{error}</p>}
          {savedMessage && <p className="course-saved-message" role="status">{savedMessage}</p>}

          <div className="owner-course-actions">
            {course && (
              <button
                type="button"
                className="btn-glass owner-ad-delete"
                onClick={async () => {
                  if (!window.confirm(`Delete "${course.title}" and its lessons?`)) return;
                  if (await onDeleteCourse(course)) {
                    setSavedMessage('Course deleted.');
                    onClose();
                  } else {
                    setError('Could not delete this course. Check browser storage or Supabase sync.');
                  }
                }}
              >
                <Trash2 size={17} />
                <span>Delete Course</span>
              </button>
            )}
            <button type="button" className="btn-glass" onClick={onClose}>Close</button>
            <button type="submit" className="btn-primary" disabled={isSaving}>
              <ImagePlus size={17} />
              <span>
                {isSaving
                  ? 'Saving Course...'
                  : course
                    ? 'Save Course Changes'
                    : 'Create Course'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
