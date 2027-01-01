import type { OwnerAd } from '../types/app.ts';
import { getSafeAdHref } from './adLinks.ts';

export const LESSONS_PER_AD_TRIGGER = 5;

export interface CourseWatchProgress {
  watchedLessonIds: string[];
  lastTriggeredMilestone: number;
}

export interface SafeActiveAd {
  id: string;
  title?: string;
  imageData: string;
  href: string;
  opensNewTab: boolean;
}

export const EMPTY_COURSE_WATCH_PROGRESS: CourseWatchProgress = {
  watchedLessonIds: [],
  lastTriggeredMilestone: 0,
};

export function normalizeCourseWatchProgress(value: unknown): CourseWatchProgress {
  if (!value || typeof value !== 'object') {
    return { ...EMPTY_COURSE_WATCH_PROGRESS, watchedLessonIds: [] };
  }
  const raw = value as Record<string, unknown>;
  const watchedLessonIds = Array.isArray(raw.watchedLessonIds)
    ? [
        ...new Set(
          raw.watchedLessonIds
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim())
            .filter(Boolean)
        ),
      ]
    : [];
  const lastTriggeredMilestone =
    typeof raw.lastTriggeredMilestone === 'number' &&
    Number.isFinite(raw.lastTriggeredMilestone) &&
    raw.lastTriggeredMilestone >= 0
      ? Math.floor(raw.lastTriggeredMilestone)
      : 0;

  return {
    watchedLessonIds,
    lastTriggeredMilestone,
  };
}

export function getAdMilestoneCount(watchedCount: number): number {
  if (!Number.isFinite(watchedCount) || watchedCount <= 0) return 0;
  return Math.floor(watchedCount / LESSONS_PER_AD_TRIGGER);
}

export function recordWatchedLesson(
  progress: CourseWatchProgress,
  lessonId: string,
  hasActiveAds: boolean
): {
  nextProgress: CourseWatchProgress;
  shouldShowAds: boolean;
  milestone: number;
} {
  const cleanId = lessonId.trim();
  const current = normalizeCourseWatchProgress(progress);
  if (!cleanId) {
    return {
      nextProgress: current,
      shouldShowAds: false,
      milestone: current.lastTriggeredMilestone,
    };
  }

  const watchedLessonIds = current.watchedLessonIds.includes(cleanId)
    ? current.watchedLessonIds
    : [...current.watchedLessonIds, cleanId];

  const milestone = getAdMilestoneCount(watchedLessonIds.length);
  const shouldShowAds = hasActiveAds && milestone > current.lastTriggeredMilestone;

  return {
    nextProgress: {
      watchedLessonIds,
      lastTriggeredMilestone: shouldShowAds
        ? milestone
        : current.lastTriggeredMilestone,
    },
    shouldShowAds,
    milestone,
  };
}

export function toggleWatchedLesson(
  progress: CourseWatchProgress,
  lessonId: string,
  hasActiveAds: boolean
): {
  nextProgress: CourseWatchProgress;
  shouldShowAds: boolean;
  milestone: number;
} {
  const cleanId = lessonId.trim();
  const current = normalizeCourseWatchProgress(progress);
  if (!cleanId) {
    return {
      nextProgress: current,
      shouldShowAds: false,
      milestone: current.lastTriggeredMilestone,
    };
  }

  if (current.watchedLessonIds.includes(cleanId)) {
    return {
      nextProgress: {
        ...current,
        watchedLessonIds: current.watchedLessonIds.filter((id) => id !== cleanId),
      },
      shouldShowAds: false,
      milestone: current.lastTriggeredMilestone,
    };
  }

  return recordWatchedLesson(current, cleanId, hasActiveAds);
}

export function getActiveOwnerAds(
  ads: OwnerAd[],
  origin?: string
): SafeActiveAd[] {
  const resolvedOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  const items: SafeActiveAd[] = [];

  for (const ad of ads) {
    if (!ad.active || typeof ad.imageData !== 'string' || !ad.imageData.startsWith('data:image/')) {
      continue;
    }
    const href = getSafeAdHref(ad.targetLink);
    if (!href) continue;

    let opensNewTab = false;
    try {
      opensNewTab = Boolean(
        resolvedOrigin && new URL(href, resolvedOrigin).origin !== resolvedOrigin
      );
    } catch {
      opensNewTab = false;
    }

    const title = ad.title?.trim();
    items.push({
      id: ad.id,
      ...(title ? { title } : {}),
      imageData: ad.imageData,
      href,
      opensNewTab,
    });
  }

  return items;
}
