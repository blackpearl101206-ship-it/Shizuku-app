import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  writeBatch,
} from 'firebase/firestore';
import type { CourseInfo, CourseVideo, OwnerAd } from '../types/app';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { isSavedAd, isSavedCourse, isSavedVideo } from '../utils/persistedData';

interface RemoteCourseDocument {
  pageNumber: number;
  courseData: unknown;
  coverImageChunkCount?: number;
}

interface RemoteLessonDocument {
  courseId: string;
  position: number;
  lessonData: unknown;
}

interface RemoteAdDocument {
  adData: unknown;
  imageChunkCount?: number;
}

export interface RemoteAppData {
  courses: CourseInfo[];
  ads: OwnerAd[];
}

const IMAGE_CHUNK_SIZE = 400_000;
const FIREBASE_TIMEOUT_MS = 20_000;

function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error(`${label} timed out after ${Math.round(FIREBASE_TIMEOUT_MS / 1000)}s.`);
      error.name = 'TimeoutError';
      reject(error);
    }, FIREBASE_TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

function isValidPageNumber(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

function validationError(message: string): Error {
  return new Error(`Firebase data validation failed: ${message}`);
}

function jsonSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function lessonDocumentId(courseId: string, videoId: string): string {
  return `${encodeURIComponent(courseId)}~${encodeURIComponent(videoId)}`;
}

function splitImage(image: string | undefined): string[] {
  if (!image?.startsWith('data:image/')) return [];
  const chunks: string[] = [];
  for (let start = 0; start < image.length; start += IMAGE_CHUNK_SIZE) {
    chunks.push(image.slice(start, start + IMAGE_CHUNK_SIZE));
  }
  return chunks;
}

async function loadImageChunks(
  parentCollection: 'courses' | 'ads',
  parentId: string,
  subcollection: 'coverImage' | 'image',
  expectedCount: number
): Promise<string> {
  if (!Number.isInteger(expectedCount) || expectedCount < 1) {
    throw validationError(`image for "${parentId}" has an invalid chunk count.`);
  }
  const snapshot = await getDocs(collection(db, parentCollection, parentId, subcollection));
  const chunks = snapshot.docs
    .map((chunk) => chunk.data() as { index: number; value: unknown })
    .sort((left, right) => left.index - right.index);
  if (
    chunks.length !== expectedCount ||
    chunks.some(
      (chunk, index) =>
        chunk.index !== index || typeof chunk.value !== 'string'
    )
  ) {
    throw validationError(`image for "${parentId}" is incomplete.`);
  }
  return chunks.map((chunk) => chunk.value as string).join('');
}

export async function loadFirebaseData(): Promise<RemoteAppData | null> {
  if (!isFirebaseConfigured) {
    console.warn(
      'Firebase is not configured. Please check your .env file for VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID, etc.'
    );
    return null;
  }

  try {
    const [courseSnapshot, lessonSnapshot, adSnapshot] = await withTimeout(
      Promise.all([
        getDocs(collection(db, 'courses')),
        getDocs(collection(db, 'lessons')),
        getDocs(collection(db, 'ads')),
      ]),
      'Firebase content fetch'
    );

    const lessonsByCourse = new Map<string, Array<{ position: number; video: CourseVideo }>>();
    for (const snapshot of lessonSnapshot.docs) {
      const row = snapshot.data() as RemoteLessonDocument;
      if (
        typeof row.courseId !== 'string' ||
        !Number.isInteger(row.position) ||
        !isSavedVideo(row.lessonData)
      ) {
        console.warn(`[Firebase] Skipped lesson "${snapshot.id}": Invalid lesson data or missing courseId/position.`);
        continue;
      }
      const lessons = lessonsByCourse.get(row.courseId) ?? [];
      lessons.push({ position: row.position, video: row.lessonData });
      lessonsByCourse.set(row.courseId, lessons);
    }

    const coursePromises: Array<Promise<CourseInfo | null>> = courseSnapshot.docs.map(async (snapshot) => {
      const row = snapshot.data() as RemoteCourseDocument;
      const courseData = row.courseData as Partial<CourseInfo> | null;
      if (
        !courseData ||
        typeof courseData !== 'object' ||
        !isValidPageNumber(row.pageNumber)
      ) {
        console.warn(`[Firebase] Skipped course "${snapshot.id}": Missing courseData object or valid pageNumber.`);
        return null;
      }
      const videos = (lessonsByCourse.get(snapshot.id) ?? [])
        .sort((left, right) => left.position - right.position)
        .map(({ video }) => video);
      let coverImage: string | undefined = courseData.coverImage;
      if (typeof row.coverImageChunkCount === 'number' && row.coverImageChunkCount > 0) {
        try {
          coverImage = await withTimeout(
            loadImageChunks(
              'courses',
              snapshot.id,
              'coverImage',
              row.coverImageChunkCount
            ),
            `Course image load (${snapshot.id})`
          );
        } catch (imgError) {
          console.warn(`[Firebase] Failed to load cover image for course "${snapshot.id}":`, imgError);
          coverImage = undefined;
        }
      }
      const course: unknown = {
        ...courseData,
        id: snapshot.id,
        pageNumber: row.pageNumber,
        coverImage,
        videos,
      };
      if (!isSavedCourse(course)) {
        console.warn(`[Firebase] Skipped course "${snapshot.id}": Data does not match expected course schema.`, course);
        return null;
      }
      return course;
    });

    const coursesRaw = await Promise.all(coursePromises);
    const validCourses = coursesRaw.filter((course): course is CourseInfo => course !== null);
    const courses: CourseInfo[] = validCourses.sort((left, right) => left.pageNumber - right.pageNumber);

    const adPromises: Array<Promise<OwnerAd | null>> = adSnapshot.docs.map(async (snapshot) => {
      const row = snapshot.data() as RemoteAdDocument;
      const adData = row.adData as Partial<OwnerAd> | null;
      if (!adData || typeof adData !== 'object') {
        console.warn(`[Firebase] Skipped ad "${snapshot.id}": Missing adData object.`);
        return null;
      }
      let imageData: string | undefined = adData.imageData;
      if (typeof row.imageChunkCount === 'number' && row.imageChunkCount > 0) {
        try {
          imageData = await withTimeout(
            loadImageChunks('ads', snapshot.id, 'image', row.imageChunkCount),
            `Ad image load (${snapshot.id})`
          );
        } catch (imgError) {
          console.warn(`[Firebase] Failed to load image for ad "${snapshot.id}":`, imgError);
          return null;
        }
      }
      const ad: unknown = { ...adData, id: snapshot.id, imageData };
      if (!isSavedAd(ad)) {
        console.warn(`[Firebase] Skipped ad "${snapshot.id}": Data does not match expected ad schema.`, ad);
        return null;
      }
      return ad;
    });

    const adsRaw = await Promise.all(adPromises);
    const ads: OwnerAd[] = adsRaw.filter((ad): ad is OwnerAd => ad !== null);

    return { courses, ads };
  } catch (error) {
    console.error('Firebase read failed:', error);
    throw error;
  }
}

export function subscribeFirebaseData(
  onData: (data: RemoteAppData) => void,
  onError: (error: unknown) => void
): () => void {
  if (!isFirebaseConfigured) return () => undefined;

  let active = true;
  let refreshInFlight = false;
  let pendingRefresh = false;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;

  const runRefresh = () => {
    if (!active) return;
    if (refreshInFlight) {
      pendingRefresh = true;
      return;
    }
    refreshInFlight = true;
    void loadFirebaseData()
      .then((data) => {
        if (active && data) onData(data);
      })
      .catch((error: unknown) => {
        if (active) onError(error);
      })
      .finally(() => {
        refreshInFlight = false;
        if (active && pendingRefresh) {
          pendingRefresh = false;
          runRefresh();
        }
      });
  };

  const scheduleRefresh = () => {
    if (!active) return;
    if (debounceTimer !== undefined) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = undefined;
      runRefresh();
    }, 100);
  };

  const handleSnapshotError = (error: unknown) => {
    if (active) onError(error);
  };

  const unsubs = [
    onSnapshot(collection(db, 'courses'), scheduleRefresh, handleSnapshotError),
    onSnapshot(collection(db, 'lessons'), scheduleRefresh, handleSnapshotError),
    onSnapshot(collection(db, 'ads'), scheduleRefresh, handleSnapshotError),
  ];

  return () => {
    active = false;
    if (debounceTimer !== undefined) clearTimeout(debounceTimer);
    unsubs.forEach((unsubscribe) => unsubscribe());
  };
}

async function commitInChunks(
  operations: Array<(batch: ReturnType<typeof writeBatch>) => void>
): Promise<void> {
  for (let start = 0; start < operations.length; start += 450) {
    const batch = writeBatch(db);
    operations.slice(start, start + 450).forEach((operation) => operation(batch));
    await batch.commit();
  }
}

async function writeFirebaseData(courses: CourseInfo[], ads: OwnerAd[]): Promise<void> {
  const invalidCourse = courses.find(
    (course) =>
      !isSavedCourse(course) ||
      !course.id.trim() ||
      course.id.includes('/') ||
      !isValidPageNumber(course.pageNumber)
  );
  if (invalidCourse) {
    throw validationError(`course "${invalidCourse.id}" has invalid fields or page number.`);
  }
  if (new Set(courses.map((course) => course.id)).size !== courses.length) {
    throw validationError('duplicate course IDs.');
  }

  const invalidAd = ads.find((ad) => !isSavedAd(ad) || !ad.id.trim() || ad.id.includes('/'));
  if (invalidAd) throw validationError(`ad "${invalidAd.id}" has invalid fields.`);
  if (new Set(ads.map((ad) => ad.id)).size !== ads.length) {
    throw validationError('duplicate ad IDs.');
  }

  const lessonRows = courses.flatMap((course) =>
    course.videos.map((video, position) => ({
      id: lessonDocumentId(course.id, video.id),
      courseId: course.id,
      position,
      lessonData: jsonSafe(video),
    }))
  );
  if (new Set(lessonRows.map((lesson) => lesson.id)).size !== lessonRows.length) {
    throw validationError('lesson IDs must be unique across all courses.');
  }

  const [existingCourses, existingLessons, existingAds] = await Promise.all([
    getDocs(collection(db, 'courses')),
    getDocs(collection(db, 'lessons')),
    getDocs(collection(db, 'ads')),
  ]);
  const [existingCourseChunks, existingAdChunks] = await Promise.all([
    Promise.all(existingCourses.docs.map(async (snapshot) => ({
      id: snapshot.id,
      chunks: (await getDocs(collection(db, 'courses', snapshot.id, 'coverImage'))).docs,
    }))),
    Promise.all(existingAds.docs.map(async (snapshot) => ({
      id: snapshot.id,
      chunks: (await getDocs(collection(db, 'ads', snapshot.id, 'image'))).docs,
    }))),
  ]);
  const nextCourseIds = new Set<string>(courses.map((course) => course.id));
  const nextLessonIds = new Set(lessonRows.map((lesson) => lesson.id));
  const nextAdIds = new Set(ads.map((ad) => ad.id));
  const courseImages = new Map<string, string[]>(
    courses.map((course) => [course.id, splitImage(course.coverImage)])
  );
  const adImages = new Map<string, string[]>(
    ads.map((ad) => [ad.id, splitImage(ad.imageData)])
  );
  const operations: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  for (const course of courses) {
    const imageChunks = courseImages.get(course.id) ?? [];
    const { videos: _videos, ...courseFields } = course;
    const { coverImage: _coverImage, ...courseFieldsWithoutImage } = courseFields;
    const courseData = jsonSafe(
      imageChunks.length > 0 ? courseFieldsWithoutImage : courseFields
    );
    operations.push((batch) =>
      batch.set(doc(db, 'courses', course.id), {
        pageNumber: course.pageNumber,
        courseData,
        coverImageChunkCount: imageChunks.length,
      })
    );
    imageChunks.forEach((value, index) => {
      operations.push((batch) =>
        batch.set(doc(db, 'courses', course.id, 'coverImage', String(index)), {
          index,
          value,
        })
      );
    });
  }
  for (const lesson of lessonRows) {
    operations.push((batch) =>
      batch.set(doc(db, 'lessons', lesson.id), {
        courseId: lesson.courseId,
        position: lesson.position,
        lessonData: lesson.lessonData,
      })
    );
  }
  for (const ad of ads) {
    const { imageData: _imageData, ...adFields } = ad;
    const imageChunks = adImages.get(ad.id) ?? [];
    operations.push((batch) => batch.set(doc(db, 'ads', ad.id), {
      adData: jsonSafe(adFields),
      imageChunkCount: imageChunks.length,
    }));
    imageChunks.forEach((value, index) => {
      operations.push((batch) =>
        batch.set(doc(db, 'ads', ad.id, 'image', String(index)), {
          index,
          value,
        })
      );
    });
  }
  existingLessons.docs.forEach((snapshot) => {
    if (!nextLessonIds.has(snapshot.id)) {
      operations.push((batch) => batch.delete(snapshot.ref));
    }
  });
  existingCourses.docs.forEach((snapshot) => {
    if (!nextCourseIds.has(snapshot.id)) {
      operations.push((batch) => batch.delete(snapshot.ref));
    }
  });
  existingAds.docs.forEach((snapshot) => {
    if (!nextAdIds.has(snapshot.id)) {
      operations.push((batch) => batch.delete(snapshot.ref));
    }
  });
  existingCourseChunks.forEach(({ id, chunks }) => {
    const nextCount = courseImages.get(id)?.length ?? 0;
    chunks.forEach((chunk) => {
      if (Number(chunk.id) >= nextCount || !courseImages.has(id)) {
        operations.push((batch) => batch.delete(chunk.ref));
      }
    });
  });
  existingAdChunks.forEach(({ id, chunks }) => {
    const nextCount = adImages.get(id)?.length ?? 0;
    chunks.forEach((chunk) => {
      if (Number(chunk.id) >= nextCount || !adImages.has(id)) {
        operations.push((batch) => batch.delete(chunk.ref));
      }
    });
  });
  await commitInChunks(operations);
}

let pendingWrite: Promise<void> = Promise.resolve();

export function saveFirebaseData(
  courses: CourseInfo[],
  ads: OwnerAd[]
): Promise<void> {
  if (!isFirebaseConfigured) return Promise.resolve();
  pendingWrite = pendingWrite
    .catch(() => undefined)
    .then(() => writeFirebaseData(courses, ads));
  return pendingWrite;
}
