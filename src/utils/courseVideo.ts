import { extractYouTubeVideoId } from './youtube.ts';

export interface ParsedCourseVideo {
  videoId: string;
  videoUrl?: string;
  videoType: 'youtube' | 'file';
}

export function parseCourseVideoLink(input: string): ParsedCourseVideo | null {
  const value = input.trim();
  const videoId = extractYouTubeVideoId(value);
  if (videoId) return { videoId, videoType: 'youtube' };

  try {
    const url = new URL(value);
    if (
      (url.protocol !== 'http:' && url.protocol !== 'https:') ||
      url.username ||
      url.password ||
      !/\.(mp4|webm|ogg)$/i.test(url.pathname)
    ) {
      return null;
    }

    return { videoId: '', videoUrl: url.href, videoType: 'file' };
  } catch {
    return null;
  }
}

export function getSafeCourseImageSource(input: string): string | null {
  const value = input.trim();
  if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(value)) return value;
  if (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) {
    return value;
  }

  try {
    const url = new URL(value);
    if (
      (url.protocol !== 'http:' && url.protocol !== 'https:') ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}
