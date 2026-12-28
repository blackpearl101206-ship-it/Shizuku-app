import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSavedCourse,
  normalizeSavedCourse,
  normalizeSavedVideo,
} from '../src/utils/persistedData.ts';
import { normalizeSavedCourses } from '../src/utils/coursePages.ts';

test('normalizeSavedVideo accepts YouTube lessons with empty or null videoUrl and missing optional fields', () => {
  const video = normalizeSavedVideo({
    id: 'lesson-1',
    title: 'Intro Lesson',
    videoId: 'kUMe1FH4CDg',
    videoUrl: '',
    instructor: null,
    duration: '',
    summaryLetters: null,
    keyTakeaways: undefined,
    referenceApp: null,
  });

  assert.ok(video);
  assert.equal(video.videoId, 'kUMe1FH4CDg');
  assert.equal(video.videoType, 'youtube');
  assert.equal(video.videoUrl, undefined);
  assert.equal(video.instructor, 'Course Owner');
  assert.equal(video.duration, 'Not specified');
  assert.deepEqual(video.summaryLetters, []);
  assert.deepEqual(video.keyTakeaways, []);
  assert.equal(video.referenceApp, undefined);
});

test('normalizeSavedCourse safely handles null optional metadata and deduplicates lesson IDs', () => {
  const course = normalizeSavedCourse({
    id: 'owner-course-safe',
    title: 'Safe CMS Course',
    subtitle: null,
    description: null,
    category: null,
    level: null,
    duration: null,
    tags: null,
    coverImage: null,
    conclusionNotes: null,
    videos: [
      { id: 'dup', title: 'First', videoId: 'kUMe1FH4CDg', videoUrl: '' },
      { id: 'dup', title: 'Second', videoId: '1Rs2ND1icYc' },
      { id: 'bad', title: 'Broken', videoId: 'not-a-valid-id' },
    ],
  });

  assert.ok(course);
  assert.equal(course.videos.length, 2);
  assert.deepEqual(
    course.videos.map((v) => v.id),
    ['dup', 'dup-2']
  );
  assert.equal(isSavedCourse(course), true);
});

test('normalizeSavedCourses deduplicates repeated course IDs without colliding page numbers', () => {
  const first = normalizeSavedCourse({
    id: 'owner-course-x',
    title: 'Old Title',
    videos: [],
  })!;
  const second = normalizeSavedCourse({
    id: 'owner-course-x',
    title: 'Updated Title',
    videos: [],
  })!;

  const result = normalizeSavedCourses([first, second]);
  assert.equal(result.length, 1);
  assert.equal(result[0].title, 'Updated Title');
  assert.equal(result[0].pageNumber, 11);
});
