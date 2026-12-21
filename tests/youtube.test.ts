import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractYouTubeVideoId,
  getYouTubeEmbedUrl,
  isValidYouTubeVideoId,
} from '../src/utils/youtube.ts';
import { DEFAULT_COURSES } from '../src/data/courses.ts';
import { verifyOwnerPassword } from '../src/utils/ownerAuth.ts';
import {
  getSafeCourseImageSource,
  parseCourseVideoLink,
} from '../src/utils/courseVideo.ts';
import {
  getTotalPageCount,
  normalizeSavedCourses,
} from '../src/utils/coursePages.ts';
import { isSavedCourse } from '../src/utils/persistedData.ts';

test('extractYouTubeVideoId handles raw 11-char IDs, standard watch URLs, short youtu.be URLs, and embed URLs', () => {
  assert.equal(extractYouTubeVideoId('kUMe1FH4CDg'), 'kUMe1FH4CDg');
  assert.equal(
    extractYouTubeVideoId('https://www.youtube.com/watch?v=kUMe1FH4CDg'),
    'kUMe1FH4CDg'
  );
  assert.equal(
    extractYouTubeVideoId('https://www.youtube.com/watch?v=1Rs2ND1icYc&t=120s'),
    '1Rs2ND1icYc'
  );
  assert.equal(
    extractYouTubeVideoId('https://youtu.be/rfscVS0vtbw?si=share123'),
    'rfscVS0vtbw'
  );
  assert.equal(
    extractYouTubeVideoId('https://www.youtube.com/embed/HXV3zeQKqGY?rel=0'),
    'HXV3zeQKqGY'
  );
  assert.equal(
    extractYouTubeVideoId('https://youtube.com/embed/HXV3zeQKqGY'),
    'HXV3zeQKqGY'
  );
  assert.equal(extractYouTubeVideoId('https://example.com/not-youtube'), null);
  assert.equal(
    extractYouTubeVideoId('https://example.com/youtube.com/embed/HXV3zeQKqGY'),
    null
  );
  assert.equal(extractYouTubeVideoId('short'), null);
});

test('getYouTubeEmbedUrl renders exact embed format with ?rel=0', () => {
  assert.equal(
    getYouTubeEmbedUrl('kUMe1FH4CDg'),
    'https://www.youtube.com/embed/kUMe1FH4CDg?rel=0'
  );
  assert.equal(
    getYouTubeEmbedUrl('https://youtu.be/vLnPwxZdW4Y'),
    'https://www.youtube.com/embed/vLnPwxZdW4Y?rel=0'
  );
});

test('course video links accept YouTube and direct media URLs but reject unsafe or non-media URLs', () => {
  assert.deepEqual(
    parseCourseVideoLink('https://youtu.be/kUMe1FH4CDg'),
    { videoId: 'kUMe1FH4CDg', videoType: 'youtube' }
  );
  assert.deepEqual(
    parseCourseVideoLink('https://media.example.com/lesson.mp4?token=abc'),
    {
      videoId: '',
      videoUrl: 'https://media.example.com/lesson.mp4?token=abc',
      videoType: 'file',
    }
  );
  assert.equal(parseCourseVideoLink('javascript:alert(1)'), null);
  assert.equal(parseCourseVideoLink('https://example.com/course-page'), null);
});

test('course cover sources reject executable and protocol-relative URLs', () => {
  assert.equal(getSafeCourseImageSource('javascript:alert(1)'), null);
  assert.equal(getSafeCourseImageSource('//example.com/cover.jpg'), null);
  assert.equal(
    getSafeCourseImageSource('https://example.com/cover.jpg'),
    'https://example.com/cover.jpg'
  );
  assert.equal(
    getSafeCourseImageSource('data:image/png;base64,abc'),
    'data:image/png;base64,abc'
  );
});

test('saved courses accept an empty cover image as no cover', () => {
  const courseWithoutCover = {
    ...DEFAULT_COURSES[0],
    id: 'owner-course-without-cover',
    pageNumber: 11,
    coverImage: '',
    isOwnerCreated: true,
  };

  assert.equal(isSavedCourse(courseWithoutCover), true);
});

test('All 7 default courses (Pages 4-10) have valid 11-char videoIds, summaries, and reference apps', () => {
  assert.equal(DEFAULT_COURSES.length, 7);
  const expectedTitles = [
    'HTML Course',
    'CSS Course',
    'Java Script Course',
    'Java Course',
    'Phyton Course',
    'C++ Course',
    'Database Course',
  ];
  assert.deepEqual(
    DEFAULT_COURSES.map((c) => c.title),
    expectedTitles
  );

  for (const course of DEFAULT_COURSES) {
    assert.ok(course.videos.length >= 1, `${course.title} must have a video`);
    for (const v of course.videos) {
      assert.ok(
        isValidYouTubeVideoId(v.videoId),
        `${course.title} videoId "${v.videoId}" must be 11 chars`
      );
      assert.ok(v.summaryLetters.length >= 2);
      assert.ok(v.referenceApp.name.length > 0);
      assert.ok(v.referenceApp.codeSnippet.length > 0);
    }
  }
});

test('new and legacy owner courses receive sequential pages after the default courses', () => {
  const existingDefault = { ...DEFAULT_COURSES[0] };
  const legacyOwnerCourse = {
    ...DEFAULT_COURSES[0],
    id: 'owner-course-legacy',
    pageNumber: 0,
    title: 'Legacy course',
    isOwnerCreated: true,
  };
  const newOwnerCourse = {
    ...DEFAULT_COURSES[0],
    id: 'owner-course-new',
    pageNumber: 0,
    title: 'New course',
    isOwnerCreated: true,
  };

  const savedCourses = normalizeSavedCourses([
    existingDefault,
    legacyOwnerCourse,
    newOwnerCourse,
  ]);

  assert.deepEqual(
    savedCourses.map((course) => course.pageNumber),
    [4, 11, 12]
  );
  assert.equal(
    getTotalPageCount([...DEFAULT_COURSES, ...savedCourses.slice(1)]),
    13
  );
});

test('verifyOwnerPassword accepts only Owner12345##', () => {
  assert.equal(verifyOwnerPassword('Owner12345##'), true);
  assert.equal(verifyOwnerPassword('owner12345##'), false);
  assert.equal(verifyOwnerPassword('Owner12345#'), false);
  assert.equal(verifyOwnerPassword(''), false);
});
