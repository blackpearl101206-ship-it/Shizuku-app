import { DEFAULT_COURSES } from '../data/courses.ts';
import type { CourseId, CourseInfo } from '../types/app.ts';

export function normalizeSavedCourses(courses: CourseInfo[]): CourseInfo[] {
  const defaultPageNumbers = new Map(
    DEFAULT_COURSES.map((course) => [course.id, course.pageNumber])
  );
  let nextPageNumber =
    Math.max(3, ...DEFAULT_COURSES.map((course) => course.pageNumber)) + 1;

  return courses.map((course) => {
    const defaultPageNumber = defaultPageNumbers.get(course.id as CourseId);
    if (defaultPageNumber !== undefined) {
      return { ...course, pageNumber: defaultPageNumber };
    }

    return { ...course, pageNumber: nextPageNumber++ };
  });
}

export function getTotalPageCount(courses: CourseInfo[]): number {
  return Math.max(3, ...courses.map((course) => course.pageNumber)) + 1;
}
