import { DEFAULT_COURSES } from '../data/courses.ts';
import type { CourseId, CourseInfo } from '../types/app.ts';

export function normalizeSavedCourses(courses: CourseInfo[]): CourseInfo[] {
  const defaultPageNumbers = new Map(
    DEFAULT_COURSES.map((course) => [course.id, course.pageNumber])
  );
  let nextPageNumber =
    Math.max(3, ...DEFAULT_COURSES.map((course) => course.pageNumber)) + 1;

  // Deduplicate by course id (last write wins) to avoid duplicate keys or page collisions.
  const dedupedMap = new Map<string, CourseInfo>();
  for (const course of courses) {
    if (!course?.id) continue;
    dedupedMap.set(course.id, course);
  }

  return [...dedupedMap.values()].map((course) => {
    const defaultPageNumber = defaultPageNumbers.get(course.id as CourseId);
    if (defaultPageNumber !== undefined) {
      return { ...course, pageNumber: defaultPageNumber };
    }

    return { ...course, pageNumber: nextPageNumber++ };
  });
}

export function getTotalPageCount(courses: CourseInfo[]): number {
  if (courses.length === 0) return 4;
  return Math.max(3, ...courses.map((course) => course.pageNumber)) + 1;
}
