export type ThemeMode = 'light' | 'night';

export type CourseId =
  | 'html'
  | 'css'
  | 'javascript'
  | 'java'
  | 'phyton'
  | 'cpp'
  | 'database';

export type CourseKey = CourseId | `owner-course-${string}`;

export type PageId =
  | 'loading'     // Page 1
  | 'register'    // Page 2
  | 'selection'   // Page 3
  | CourseKey     // Course pages
  | 'conclusion'; // Page 11

export interface ReferenceApplication {
  name: string;
  tagline: string;
  stack: string[];
  description: string;
  liveFeatures: string[];
  codeSnippet: string;
  codeLanguage: string;
}

export interface CourseVideo {
  id: string;
  videoId: string;
  videoUrl?: string;
  videoType?: 'youtube' | 'file';
  title: string;
  instructor: string;
  duration: string;
  level: 'Beginner' | 'Intermediate' | 'Masterclass';
  summaryLetters: string[];
  lessonNotes?: string;
  keyTakeaways: string[];
  referenceApp?: ReferenceApplication;
  isOwnerAdded?: boolean;
  addedAt?: string;
}

export interface CourseInfo {
  id: CourseKey;
  pageNumber: number;
  title: string;
  subtitle: string;
  badge: string;
  accentFrom: string;
  accentTo: string;
  glowColor: string;
  iconKey: string;
  videos: CourseVideo[];
  description?: string;
  category?: string;
  level?: string;
  duration?: string;
  tags?: string[];
  coverImage?: string;
  conclusionNotes?: string;
  isOwnerCreated?: boolean;
}

export interface RegisteredUser {
  gmail: string;
  displayName: string;
  registeredAt: string;
}

export interface UserSubscription {
  id: string;
  user_id: string;
  email: string;
  status: 'active' | 'expired' | 'revoked';
  unlocked_at: string | null;
  expires_at: string | null;
  unlocked_by: string | null;
  order_id: string | null;
  updated_at: string;
}

export interface OwnerAd {
  id: string;
  title?: string;
  imageData: string;
  targetLink: string;
  active: boolean;
  createdAt: string;
}
