/**
 * Validates and extracts an 11-character YouTube videoId from:
 * - Standard watch URLs (e.g. https://www.youtube.com/watch?v=kUMe1FH4CDg)
 * - Short youtu.be URLs (e.g. https://youtu.be/kUMe1FH4CDg?si=...)
 * - Embed / Shorts / Live URLs (e.g. https://www.youtube.com/embed/kUMe1FH4CDg)
 * - Raw 11-character videoId strings
 */
const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

export function isValidYouTubeVideoId(id: string): boolean {
  return YOUTUBE_ID_REGEX.test(id.trim());
}

export function extractYouTubeVideoId(rawInput: string): string | null {
  const input = rawInput.trim();
  if (!input) return null;

  // 1. Direct 11-character videoId
  if (YOUTUBE_ID_REGEX.test(input)) {
    return input;
  }

  // 2. Try parsing as URL (auto-prepend https:// if user omitted protocol)
  const normalized = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  try {
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();

    // Short youtu.be/<id>
    if (host === 'youtu.be') {
      const candidate = url.pathname.split('/').filter(Boolean)[0] ?? '';
      return YOUTUBE_ID_REGEX.test(candidate) ? candidate : null;
    }

    // Standard youtube.com / m.youtube.com / youtube-nocookie.com
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      // Standard ?v=VIDEO_ID
      const vParam = url.searchParams.get('v')?.trim() ?? '';
      if (YOUTUBE_ID_REGEX.test(vParam)) {
        return vParam;
      }

      // /embed/<id>, /shorts/<id>, /live/<id>, /v/<id>
      const segments = url.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        ['embed', 'shorts', 'live', 'v'].includes(segments[0].toLowerCase())
      ) {
        const candidate = segments[1];
        return YOUTUBE_ID_REGEX.test(candidate) ? candidate : null;
      }
    }
  } catch {
    // Fall through to regex fallback
  }

  return null;
}

export function getYouTubeEmbedUrl(videoId: string): string {
  const safeId = extractYouTubeVideoId(videoId);
  if (!safeId) {
    throw new Error('Cannot create an embed URL from an invalid YouTube video ID.');
  }
  return `https://www.youtube.com/embed/${safeId}?rel=0`;
}
