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

  const validSource =
    typeof video.videoUrl === 'string'
      ? parseCourseVideoLink(video.videoUrl)?.videoType === 'file'
      : typeof video.videoId === 'string' &&
        parseCourseVideoLink(video.videoId)?.videoType === 'youtube';
  return (
    validSource &&
    (video.referenceApp === undefined || isReferenceApplication(video.referenceApp))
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
      (course.description === undefined || typeof course.description === 'string') &&
      (course.category === undefined || typeof course.category === 'string') &&
      (course.level === undefined || typeof course.level === 'string') &&
      (course.duration === undefined || typeof course.duration === 'string') &&
      (course.tags === undefined ||
        (Array.isArray(course.tags) && course.tags.every((tag) => typeof tag === 'string'))) &&
      (course.coverImage === undefined ||
        typeof course.coverImage === 'string' &&
          (course.coverImage === '' ||
            getSafeCourseImageSource(course.coverImage) !== null)) &&
      (course.conclusionNotes === undefined ||
        typeof course.conclusionNotes === 'string')
  );
}

export function isSavedAd(value: unknown): value is OwnerAd {
  const ad = value as OwnerAd | null;
  return Boolean(
    ad &&
      typeof ad.id === 'string' &&
      typeof ad.imageData === 'string' &&
      ad.imageData.startsWith('data:image/') &&
      typeof ad.targetLink === 'string' &&
      getSafeAdHref(ad.targetLink) !== null &&
      typeof ad.active === 'boolean' &&
      typeof ad.createdAt === 'string'
  );
}
