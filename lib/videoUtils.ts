export type VideoSourceType = 'youtube' | 'direct' | 'none';

export interface ParsedVideoSource {
  type: VideoSourceType;
  originalUrl: string;
  embedUrl?: string;
  videoId?: string;
  thumbnailUrl?: string;
  startSeconds?: number;
}

/**
 * Parses YouTube timestamps like "90", "1m30s", "1h2m3s" into total seconds.
 */
function parseYouTubeTimestamp(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }
  const match = trimmed.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  if (!match) return undefined;
  const hours = Number(match[1] || 0);
  const mins = Number(match[2] || 0);
  const secs = Number(match[3] || 0);
  const total = hours * 3600 + mins * 60 + secs;
  return total > 0 ? total : undefined;
}

/**
 * Extracts a clean URL if an admin accidentally pastes an <iframe> embed snippet.
 */
function extractUrlFromInput(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (trimmed.toLowerCase().includes('<iframe')) {
    const srcMatch = trimmed.match(/src=["']([^"']+)["']/i);
    if (srcMatch?.[1]) {
      return srcMatch[1].trim();
    }
  }
  return trimmed;
}

/**
 * Extracts a YouTube 11-character video ID from standard watch URLs,
 * share links (youtu.be), Shorts, Live, Music, or embed URLs.
 */
export function extractYouTubeVideoId(rawUrl?: string | null): {
  videoId: string | null;
  startSeconds?: number;
} {
  if (!rawUrl || !rawUrl.trim()) return { videoId: null };

  const cleaned = extractUrlFromInput(rawUrl);

  // Support bare 11-char ID just in case
  if (/^[a-zA-Z0-9_-]{11}$/.test(cleaned)) {
    return { videoId: cleaned };
  }

  let normalized = cleaned;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  try {
    const parsed = new URL(normalized);
    const hostname = parsed.hostname.replace(/^www\./i, '').replace(/^m\./i, '').toLowerCase();

    const startSeconds =
      parseYouTubeTimestamp(parsed.searchParams.get('t')) ??
      parseYouTubeTimestamp(parsed.searchParams.get('start'));

    // 1. Short share links: https://youtu.be/<id>?si=...
    if (hostname === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      if (seg && /^[a-zA-Z0-9_-]{11}/.test(seg)) {
        return { videoId: seg.slice(0, 11), startSeconds };
      }
    }

    // 2. Standard youtube.com / youtube-nocookie.com / music.youtube.com
    if (
      hostname === 'youtube.com' ||
      hostname === 'youtube-nocookie.com' ||
      hostname === 'music.youtube.com'
    ) {
      // /watch?v=<id>
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}/.test(vParam)) {
        return { videoId: vParam.slice(0, 11), startSeconds };
      }

      // /shorts/<id>, /embed/<id>, /live/<id>, /v/<id>, /e/<id>
      const pathParts = parsed.pathname.split('/').filter(Boolean);
      if (
        pathParts.length >= 2 &&
        ['shorts', 'embed', 'live', 'v', 'e'].includes(pathParts[0].toLowerCase())
      ) {
        const candidate = pathParts[1];
        if (candidate && /^[a-zA-Z0-9_-]{11}/.test(candidate)) {
          return { videoId: candidate.slice(0, 11), startSeconds };
        }
      }
    }
  } catch {
    // Fallback regex extraction for malformed or partial URLs
    const fallbackMatch = cleaned.match(
      /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([a-zA-Z0-9_-]{11})/i
    );
    if (fallbackMatch?.[1]) {
      return { videoId: fallbackMatch[1] };
    }
  }

  return { videoId: null };
}

/**
 * Determines whether a lesson URL is a YouTube video, a direct HTML5 video stream,
 * or empty/unplayable.
 */
export function parseVideoSource(rawUrl?: string | null): ParsedVideoSource {
  if (!rawUrl || !rawUrl.trim()) {
    return { type: 'none', originalUrl: '' };
  }

  const cleaned = extractUrlFromInput(rawUrl);
  const { videoId, startSeconds } = extractYouTubeVideoId(cleaned);

  if (videoId) {
    const params = new URLSearchParams({
      rel: '0',
      modestbranding: '1',
      playsinline: '1',
    });
    if (startSeconds && startSeconds > 0) {
      params.set('start', String(startSeconds));
    }
    return {
      type: 'youtube',
      originalUrl: cleaned,
      videoId,
      embedUrl: `https://www.youtube.com/embed/${videoId}?${params.toString()}`,
      thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      startSeconds,
    };
  }

  if (/^https?:\/\//i.test(cleaned) || cleaned.startsWith('/')) {
    return {
      type: 'direct',
      originalUrl: cleaned,
    };
  }

  return { type: 'none', originalUrl: cleaned };
}
