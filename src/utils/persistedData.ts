import type { CourseInfo, CourseVideo, OwnerAd, ReferenceApplication } from '../types/app.ts';
import { getSafeAdHref } from './adLinks.ts';
import { getSafeCourseImageSource, parseCourseVideoLink } from './courseVideo.ts';

function isReferenceApplication(value: unknown): value is ReferenceApplication {
  const app = value as ReferenceApplication | null;
  return Boolean(
    app &&
      typeof app.name === 'string' &&
      typeof app.tagline === 'string' &&
      typeof app.description === 'string' &&
      typeof app.codeLanguage === 'string' &&
      typeof app.codeSnippet === 'string' &&
      Array.isArray(app.stack) &&
      app.stack.every((item) => typeof item === 'string') &&
      Array.isArray(app.liveFeatures) &&
      app.liveFeatures.every((item) => typeof item === 'string')
  );
}

/**
 * Safely normalizes a video record from Supabase/CMS/storage.
 * Handles null/missing optional fields and empty videoUrl strings on YouTube lessons.
 * Returns null only if required fields (id, title, valid video source) are invalid.
 */
export function normalizeSavedVideo(value: unknown): CourseVideo | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;

  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!id || !title) return null;

  const rawVideoUrl =
    typeof raw.videoUrl === 'string' ? raw.videoUrl.trim() : '';
  const rawVideoId =
    typeof raw.videoId === 'string' ? raw.videoId.trim() : '';

  let videoId = '';
  let videoUrl: string | undefined;
  let videoType: 'youtube' | 'file' = 'youtube';

  if (rawVideoUrl) {
    const parsedFile = parseCourseVideoLink(rawVideoUrl);
    if (parsedFile?.videoType === 'file') {
      videoUrl = parsedFile.videoUrl;
      videoType = 'file';
    } else if (parsedFile?.videoType === 'youtube') {
      videoId = parsedFile.videoId;
      videoType = 'youtube';
    } else {
      return null;
    }
  } else if (rawVideoId) {
    const parsedYt = parseCourseVideoLink(rawVideoId);
    if (parsedYt?.videoType === 'youtube') {
      videoId = parsedYt.videoId;
      videoType = 'youtube';
    } else {
      return null;
    }
  } else {
    return null;
  }

  const levelRaw = raw.level;
  const level: CourseVideo['level'] =
    levelRaw === 'Beginner' || levelRaw === 'Intermediate' || levelRaw === 'Masterclass'
      ? levelRaw
      : 'Intermediate';

  const summaryLetters = Array.isArray(raw.summaryLetters)
    ? raw.summaryLetters.filter((item): item is string => typeof item === 'string')
    : [];

  const keyTakeaways = Array.isArray(raw.keyTakeaways)
    ? raw.keyTakeaways.filter((item): item is string => typeof item === 'string')
    : [];

  const referenceApp = isReferenceApplication(raw.referenceApp)
    ? raw.referenceApp
    : undefined;

  return {
    id,
    videoId,
    ...(videoUrl ? { videoUrl } : {}),
    videoType,
    title,
    instructor:
      typeof raw.instructor === 'string' && raw.instructor.trim()
        ? raw.instructor.trim()
        : 'Course Owner',
    duration:
      typeof raw.duration === 'string' && raw.duration.trim()
        ? raw.duration.trim()
        : 'Not specified',
    level,
    summaryLetters,
    lessonNotes:
      typeof raw.lessonNotes === 'string' && raw.lessonNotes.trim()
        ? raw.lessonNotes.trim()
        : undefined,
    keyTakeaways,
    ...(referenceApp ? { referenceApp } : {}),
    ...(typeof raw.isOwnerAdded === 'boolean' ? { isOwnerAdded: raw.isOwnerAdded } : {}),
    ...(typeof raw.addedAt === 'string' ? { addedAt: raw.addedAt } : {}),
  };
}

/**
 * Safely normalizes a course record from Supabase/CMS/storage.
 * Treats null/missing optional fields gracefully and deduplicates lesson IDs.
 */
export function normalizeSavedCourse(value: unknown): CourseInfo | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;

  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!id || !title) return null;

  const rawVideos = Array.isArray(raw.videos) ? raw.videos : [];
  const seenIds = new Set<string>();
  const videos: CourseVideo[] = [];
  for (const item of rawVideos) {
    const normalized = normalizeSavedVideo(item);
    if (!normalized) continue;
    let uniqueId = normalized.id;
    let suffix = 2;
    while (seenIds.has(uniqueId)) {
      uniqueId = `${normalized.id}-${suffix++}`;
    }
    seenIds.add(uniqueId);
    videos.push(uniqueId === normalized.id ? normalized : { ...normalized, id: uniqueId });
  }

  const rawCover =
    typeof raw.coverImage === 'string' ? raw.coverImage.trim() : '';
  const coverImage =
    rawCover && getSafeCourseImageSource(rawCover) ? rawCover : undefined;

  const tags = Array.isArray(raw.tags)
    ? raw.tags
        .filter((tag): tag is string => typeof tag === 'string')
        .map((tag) => tag.trim())
        .filter(Boolean)
    : undefined;

  const pageNumber =
    typeof raw.pageNumber === 'number' && Number.isFinite(raw.pageNumber)
      ? raw.pageNumber
      : 0;

  return {
    id: id as CourseInfo['id'],
    pageNumber,
    title,
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : '',
    badge: typeof raw.badge === 'string' ? raw.badge : 'Owner Course',
    accentFrom:
      typeof raw.accentFrom === 'string' && raw.accentFrom.trim()
        ? raw.accentFrom.trim()
        : '#436180',
    accentTo:
      typeof raw.accentTo === 'string' && raw.accentTo.trim()
        ? raw.accentTo.trim()
        : '#3c7074',
    glowColor:
      typeof raw.glowColor === 'string' && raw.glowColor.trim()
        ? raw.glowColor.trim()
        : 'rgba(122, 162, 204, 0.2)',
    iconKey:
      typeof raw.iconKey === 'string' && raw.iconKey.trim()
        ? raw.iconKey.trim()
        : 'owner-course',
    videos,
    ...(typeof raw.description === 'string' ? { description: raw.description } : {}),
    ...(typeof raw.category === 'string' ? { category: raw.category } : {}),
    ...(typeof raw.level === 'string' ? { level: raw.level } : {}),
    ...(typeof raw.duration === 'string' ? { duration: raw.duration } : {}),
    ...(tags ? { tags } : {}),
    ...(coverImage ? { coverImage } : {}),
    ...(typeof raw.conclusionNotes === 'string'
      ? { conclusionNotes: raw.conclusionNotes }
      : {}),
    ...(typeof raw.isOwnerCreated === 'boolean'
      ? { isOwnerCreated: raw.isOwnerCreated }
      : {}),
  };
}

export function isSavedVideo(value: unknown): value is CourseVideo {
  const video = value as CourseVideo | null;
  if (
    !video ||
    typeof video.id !== 'string' ||
    typeof video.title !== 'string' ||
    typeof video.instructor !== 'string' ||
    typeof video.duration !== 'string' ||
    !Array.isArray(video.summaryLetters) ||
    !video.summaryLetters.every((item) => typeof item === 'string') ||
    !Array.isArray(video.keyTakeaways) ||
    !video.keyTakeaways.every((item) => typeof item === 'string')
  ) {
    return false;
  }

  const trimmedUrl =
    typeof video.videoUrl === 'string' ? video.videoUrl.trim() : '';
  const validSource = trimmedUrl
    ? parseCourseVideoLink(trimmedUrl)?.videoType === 'file'
    : typeof video.videoId === 'string' &&
      parseCourseVideoLink(video.videoId)?.videoType === 'youtube';
  return (
    validSource &&
    (video.referenceApp === undefined ||
      video.referenceApp === null ||
      isReferenceApplication(video.referenceApp))
  );
}

export function isSavedCourse(value: unknown): value is CourseInfo {
  const course = value as CourseInfo | null;
  return Boolean(
    course &&
      typeof course.id === 'string' &&
      typeof course.title === 'string' &&
      typeof course.subtitle === 'string' &&
      typeof course.pageNumber === 'number' &&
      typeof course.badge === 'string' &&
      typeof course.accentFrom === 'string' &&
      typeof course.accentTo === 'string' &&
      typeof course.glowColor === 'string' &&
      typeof course.iconKey === 'string' &&
      Array.isArray(course.videos) &&
      course.videos.every(isSavedVideo) &&
      (course.description === undefined ||
        course.description === null ||
        typeof course.description === 'string') &&
      (course.category === undefined ||
        course.category === null ||
        typeof course.category === 'string') &&
      (course.level === undefined ||
        course.level === null ||
        typeof course.level === 'string') &&
      (course.duration === undefined ||
        course.duration === null ||
        typeof course.duration === 'string') &&
      (course.tags === undefined ||
        course.tags === null ||
        (Array.isArray(course.tags) && course.tags.every((tag) => typeof tag === 'string'))) &&
      (course.coverImage === undefined ||
        course.coverImage === null ||
        (typeof course.coverImage === 'string' &&
          (course.coverImage === '' ||
            getSafeCourseImageSource(course.coverImage) !== null))) &&
      (course.conclusionNotes === undefined ||
        course.conclusionNotes === null ||
        typeof course.conclusionNotes === 'string')
  );
}

export function isSavedAd(value: unknown): value is OwnerAd {
  const ad = value as OwnerAd | null;
  return Boolean(
    ad &&
      typeof ad.id === 'string' &&
      (ad.title === undefined || ad.title === null || typeof ad.title === 'string') &&
      typeof ad.imageData === 'string' &&
      ad.imageData.startsWith('data:image/') &&
      typeof ad.targetLink === 'string' &&
      getSafeAdHref(ad.targetLink) !== null &&
      typeof ad.active === 'boolean' &&
      typeof ad.createdAt === 'string'
  );
}
