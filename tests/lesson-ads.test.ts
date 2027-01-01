import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_COURSE_WATCH_PROGRESS,
  getActiveOwnerAds,
  LESSONS_PER_AD_TRIGGER,
  normalizeCourseWatchProgress,
  recordWatchedLesson,
  toggleWatchedLesson,
} from '../src/utils/lessonAds.ts';
import { isSavedAd } from '../src/utils/persistedData.ts';

test('shows ads only after completing 5 unique lessons in one course and advances milestones cleanly', () => {
  assert.equal(LESSONS_PER_AD_TRIGGER, 5);

  let progress = EMPTY_COURSE_WATCH_PROGRESS;
  for (let i = 1; i <= 4; i++) {
    const res = recordWatchedLesson(progress, `lesson-${i}`, true);
    assert.equal(res.shouldShowAds, false);
    progress = res.nextProgress;
  }

  // Re-watching lesson-1 does not trigger early.
  const duplicate = recordWatchedLesson(progress, 'lesson-1', true);
  assert.equal(duplicate.shouldShowAds, false);
  assert.equal(duplicate.nextProgress.watchedLessonIds.length, 4);

  // Completing the 5th unique lesson triggers ads.
  const fifth = recordWatchedLesson(progress, 'lesson-5', true);
  assert.equal(fifth.shouldShowAds, true);
  assert.equal(fifth.milestone, 1);
  assert.equal(fifth.nextProgress.lastTriggeredMilestone, 1);
  progress = fifth.nextProgress;

  // Unchecking and re-checking lesson-5 does not re-trigger milestone 1.
  const unchecked = toggleWatchedLesson(progress, 'lesson-5', true);
  assert.equal(unchecked.shouldShowAds, false);
  assert.equal(unchecked.nextProgress.watchedLessonIds.length, 4);

  const rechecked = toggleWatchedLesson(unchecked.nextProgress, 'lesson-5', true);
  assert.equal(rechecked.shouldShowAds, false);
  assert.equal(rechecked.nextProgress.lastTriggeredMilestone, 1);
  progress = rechecked.nextProgress;

  // Completing lessons 6..10 triggers milestone 2.
  for (let i = 6; i <= 9; i++) {
    const res = recordWatchedLesson(progress, `lesson-${i}`, true);
    assert.equal(res.shouldShowAds, false);
    progress = res.nextProgress;
  }
  const tenth = recordWatchedLesson(progress, 'lesson-10', true);
  assert.equal(tenth.shouldShowAds, true);
  assert.equal(tenth.milestone, 2);
  assert.equal(tenth.nextProgress.lastTriggeredMilestone, 2);
});

test('does not consume an ad milestone when there are no active ads', () => {
  let progress = EMPTY_COURSE_WATCH_PROGRESS;
  for (let i = 1; i <= 5; i++) {
    const res = recordWatchedLesson(progress, `l-${i}`, false);
    assert.equal(res.shouldShowAds, false);
    assert.equal(res.nextProgress.lastTriggeredMilestone, 0);
    progress = res.nextProgress;
  }

  // Once an active ad exists, the next watched lesson triggers the pending milestone.
  const later = recordWatchedLesson(progress, 'l-6', true);
  assert.equal(later.shouldShowAds, true);
  assert.equal(later.milestone, 1);
});

test('getActiveOwnerAds filters inactive/unsafe ads and preserves owner ordering', () => {
  const activeAds = getActiveOwnerAds(
    [
      {
        id: 'ad-1',
        title: 'First Ad',
        imageData: 'data:image/png;base64,AAAA',
        targetLink: 'https://example.com/one',
        active: true,
        createdAt: '2027-01-01T00:00:00.000Z',
      },
      {
        id: 'ad-inactive',
        imageData: 'data:image/png;base64,BBBB',
        targetLink: 'https://example.com/off',
        active: false,
        createdAt: '2027-01-01T00:00:00.000Z',
      },
      {
        id: 'ad-bad-link',
        imageData: 'data:image/png;base64,CCCC',
        targetLink: 'javascript:alert(1)',
        active: true,
        createdAt: '2027-01-01T00:00:00.000Z',
      },
      {
        id: 'ad-2',
        imageData: 'data:image/jpeg;base64,DDDD',
        targetLink: 'https://shizuku.example/promo',
        active: true,
        createdAt: '2027-01-01T00:00:00.000Z',
      },
    ],
    'https://shizuku.example'
  );

  assert.equal(activeAds.length, 2);
  assert.equal(activeAds[0].id, 'ad-1');
  assert.equal(activeAds[0].title, 'First Ad');
  assert.equal(activeAds[0].opensNewTab, true);
  assert.equal(activeAds[1].id, 'ad-2');
  assert.equal(activeAds[1].opensNewTab, false);
});

test('isSavedAd accepts ads with or without optional title and normalizeCourseWatchProgress deduplicates IDs', () => {
  assert.equal(
    isSavedAd({
      id: 'ad-legacy',
      imageData: 'data:image/png;base64,AAAA',
      targetLink: 'https://example.com',
      active: true,
      createdAt: '2027-01-01T00:00:00.000Z',
    }),
    true
  );
  assert.equal(
    isSavedAd({
      id: 'ad-titled',
      title: 'Promo Banner',
      imageData: 'data:image/png;base64,AAAA',
      targetLink: 'https://example.com',
      active: true,
      createdAt: '2027-01-01T00:00:00.000Z',
    }),
    true
  );

  const normalized = normalizeCourseWatchProgress({
    watchedLessonIds: ['a', 'a', '  b  ', '', 123],
    lastTriggeredMilestone: 1.9,
  });
  assert.deepEqual(normalized, {
    watchedLessonIds: ['a', 'b'],
    lastTriggeredMilestone: 1,
  });
});
