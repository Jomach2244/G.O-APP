import type {
  DetectedVideoMetadata,
  VideoPlaybackMethod,
  VideoResourceKind,
} from './types';

export type VideoSourceType = 'youtube' | 'direct' | 'embed' | 'download' | 'invalid' | 'none';

export interface ParsedVideoSource {
  type: VideoSourceType;
  provider: string;
  providerLabel: string;
  playbackMethod: VideoPlaybackMethod;
  resourceKind: VideoResourceKind;
  originalUrl: string;
  normalizedUrl: string;
  embedUrl?: string;
  streamUrl?: string;
  videoId?: string;
  thumbnailUrl?: string;
  startSeconds?: number;
  supportsCustomControls: boolean;
  isEmbeddable: boolean;
  warningMessage?: string;
  errorMessage?: string;
  needsServerInspection?: boolean;
}

export interface VideoProviderAdapter {
  id: string;
  label: string;
  priority: number;
  matches: (url: URL, rawInput: string) => boolean;
  resolve: (url: URL, rawInput: string) => ParsedVideoSource | null;
}

export interface VideoInspectionResponse {
  ok: boolean;
  accessible: boolean;
  embeddable: boolean;
  provider: string;
  providerLabel: string;
  playbackMethod: VideoPlaybackMethod;
  resourceKind: VideoResourceKind;
  normalizedUrl: string;
  embedUrl?: string;
  streamUrl?: string;
  videoId?: string;
  resolvedTitle?: string;
  resolvedThumbnail?: string;
  durationSeconds?: number;
  contentType?: string;
  warningMessage?: string;
  errorMessage?: string;
}

const PLAYABLE_DIRECT_VIDEO_RE = /\.(mp4|webm|mov|m4v|ogv|ogg)(\?|#|$)/i;
const PLAYABLE_AUDIO_RE = /\.(mp3|wav|m4a|aac)(\?|#|$)/i;
const NON_BROWSER_MEDIA_OR_ARCHIVE_RE =
  /\.(avi|wmv|flv|mkv|mpeg|mpg|3gp|zip|rar|7z|tar|gz|pdf|doc|docx|ppt|pptx|xls|xlsx|exe|dmg|apk)(\?|#|$)/i;
const IMAGE_FILE_RE = /\.(jpg|jpeg|png|gif|webp|svg|bmp|ico)(\?|#|$)/i;
const WEBPAGE_EXTENSION_RE = /\.(html|htm|php|asp|aspx|jsp|cfm)(\?|#|$)/i;

const KNOWN_VIDEO_CDN_HOSTS = [
  'commondatastorage.googleapis.com',
  'storage.googleapis.com',
  'res.cloudinary.com',
];

function stripSubdomainPrefixes(hostname: string): string {
  return hostname.replace(/^www\./i, '').replace(/^m\./i, '').toLowerCase();
}

/**
 * Extracts a clean URL if an admin pastes an <iframe> embed snippet or HTML anchor.
 */
export function extractUrlFromInput(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';

  if (trimmed.toLowerCase().includes('<iframe')) {
    const srcMatch = trimmed.match(/src=["']([^"']+)["']/i);
    if (srcMatch?.[1]) {
      return srcMatch[1].trim();
    }
  }
  if (trimmed.toLowerCase().includes('<source')) {
    const srcMatch = trimmed.match(/src=["']([^"']+)["']/i);
    if (srcMatch?.[1]) {
      return srcMatch[1].trim();
    }
  }
  return trimmed;
}

/**
 * Parses timestamps like "90", "90s", "1m30s", "1h2m3s" into seconds.
 */
export function parseVideoTimestamp(raw: string | null | undefined): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/^t=/i, '');
  if (/^\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    return n > 0 ? n : undefined;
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
 * Extracts a YouTube 11-character video ID from standard watch URLs,
 * share links (youtu.be), Shorts, Live, Music, or embed URLs.
 */
export function extractYouTubeVideoId(rawUrl?: string | null): {
  videoId: string | null;
  startSeconds?: number;
} {
  if (!rawUrl || !rawUrl.trim()) return { videoId: null };

  const cleaned = extractUrlFromInput(rawUrl);

  if (/^[a-zA-Z0-9_-]{11}$/.test(cleaned)) {
    return { videoId: cleaned };
  }

  let normalized = cleaned;
  if (!/^https?:\/\//i.test(normalized) && !normalized.startsWith('/')) {
    normalized = `https://${normalized}`;
  }

  try {
    const parsed = new URL(normalized);
    const hostname = stripSubdomainPrefixes(parsed.hostname);

    const startSeconds =
      parseVideoTimestamp(parsed.searchParams.get('t')) ??
      parseVideoTimestamp(parsed.searchParams.get('start'));

    if (hostname === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      if (seg && /^[a-zA-Z0-9_-]{11}/.test(seg)) {
        return { videoId: seg.slice(0, 11), startSeconds };
      }
    }

    if (
      hostname === 'youtube.com' ||
      hostname === 'youtube-nocookie.com' ||
      hostname === 'music.youtube.com'
    ) {
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}/.test(vParam)) {
        return { videoId: vParam.slice(0, 11), startSeconds };
      }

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
    const fallbackMatch = cleaned.match(
      /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([a-zA-Z0-9_-]{11})/i
    );
    if (fallbackMatch?.[1]) {
      return { videoId: fallbackMatch[1] };
    }
  }

  return { videoId: null };
}

function tryParseHttpUrl(input: string): { url: URL | null; protocolError?: string } {
  const trimmed = input.trim();
  if (!trimmed) return { url: null };

  const explicitProto = trimmed.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (explicitProto) {
    const proto = explicitProto[1].toLowerCase();
    if (proto !== 'http' && proto !== 'https') {
      return {
        url: null,
        protocolError: `Unsupported "${proto}:" link protocol. Use a public https:// video URL.`,
      };
    }
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/\s/.test(candidate) || !candidate.includes('.')) {
      return { url: null };
    }
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { url: null };
    }
    return { url: parsed };
  } catch {
    return { url: null };
  }
}

function buildInvalidSource(
  originalUrl: string,
  errorMessage: string,
  provider = 'unknown',
  providerLabel = 'Invalid Link',
  resourceKind: VideoResourceKind = 'unknown'
): ParsedVideoSource {
  return {
    type: 'invalid',
    provider,
    providerLabel,
    playbackMethod: 'invalid',
    resourceKind,
    originalUrl,
    normalizedUrl: originalUrl,
    supportsCustomControls: false,
    isEmbeddable: false,
    errorMessage,
  };
}

// ============================================================
// Extensible Video Provider Adapter Registry
// ============================================================

const BUILTIN_ADAPTERS: VideoProviderAdapter[] = [
  // 1. YouTube
  {
    id: 'youtube',
    label: 'YouTube',
    priority: 100,
    matches: (url) => {
      const host = stripSubdomainPrefixes(url.hostname);
      return (
        host === 'youtu.be' ||
        host === 'youtube.com' ||
        host === 'youtube-nocookie.com' ||
        host === 'music.youtube.com'
      );
    },
    resolve: (url, rawInput) => {
      const { videoId, startSeconds } = extractYouTubeVideoId(url.toString());
      if (!videoId) {
        return buildInvalidSource(
          rawInput,
          'This YouTube link does not point to an individual video (channels and playlists cannot be played directly). Open a specific video and paste its share or watch URL.',
          'youtube',
          'YouTube',
          'webpage'
        );
      }

      const params = new URLSearchParams({
        rel: '0',
        modestbranding: '1',
        playsinline: '1',
      });
      if (startSeconds && startSeconds > 0) {
        params.set('start', String(startSeconds));
      }

      const canonicalWatch = `https://www.youtube.com/watch?v=${videoId}`;
      return {
        type: 'youtube',
        provider: 'youtube',
        providerLabel: 'YouTube',
        playbackMethod: 'youtube_api',
        resourceKind: 'embed',
        originalUrl: rawInput,
        normalizedUrl: canonicalWatch,
        videoId,
        embedUrl: `https://www.youtube.com/embed/${videoId}?${params.toString()}`,
        thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        startSeconds,
        supportsCustomControls: true,
        isEmbeddable: true,
      };
    },
  },

  // 2. Vimeo (supports standard URLs, channels, groups, manage, player.vimeo.com, and unlisted hashes)
  {
    id: 'vimeo',
    label: 'Vimeo',
    priority: 95,
    matches: (url) => {
      const host = stripSubdomainPrefixes(url.hostname);
      return host === 'vimeo.com' || host === 'player.vimeo.com';
    },
    resolve: (url, rawInput) => {
      const host = stripSubdomainPrefixes(url.hostname);
      const parts = url.pathname.split('/').filter(Boolean);
      let videoId: string | undefined;
      let unlistedHash: string | undefined = url.searchParams.get('h') || undefined;

      if (host === 'player.vimeo.com') {
        const vidIdx = parts.findIndex((p) => p.toLowerCase() === 'video');
        if (vidIdx >= 0 && parts[vidIdx + 1] && /^\d+$/.test(parts[vidIdx + 1])) {
          videoId = parts[vidIdx + 1];
        }
      } else {
        // Check from end for numeric video ID or /<id>/<hash>
        for (let i = parts.length - 1; i >= 0; i -= 1) {
          if (/^\d{5,12}$/.test(parts[i])) {
            videoId = parts[i];
            const nextSeg = parts[i + 1];
            if (!unlistedHash && nextSeg && /^[a-f0-9]{6,16}$/i.test(nextSeg)) {
              unlistedHash = nextSeg;
            }
            break;
          }
        }
      }

      if (!videoId) {
        return buildInvalidSource(
          rawInput,
          'Could not extract a Vimeo video ID. Paste a direct Vimeo video URL (e.g. https://vimeo.com/123456789).',
          'vimeo',
          'Vimeo',
          'webpage'
        );
      }

      const startSeconds =
        parseVideoTimestamp(url.hash.replace(/^#/, '')) ??
        parseVideoTimestamp(url.searchParams.get('t'));

      const embedParams = new URLSearchParams({
        title: '0',
        byline: '0',
        portrait: '0',
        dnt: '1',
        api: '1',
      });
      if (unlistedHash) {
        embedParams.set('h', unlistedHash);
      }

      const hashSuffix = startSeconds ? `#t=${startSeconds}s` : '';
      const canonical = unlistedHash
        ? `https://vimeo.com/${videoId}/${unlistedHash}`
        : `https://vimeo.com/${videoId}`;

      return {
        type: 'embed',
        provider: 'vimeo',
        providerLabel: 'Vimeo',
        playbackMethod: 'embed_iframe',
        resourceKind: 'embed',
        originalUrl: rawInput,
        normalizedUrl: canonical,
        videoId,
        embedUrl: `https://player.vimeo.com/video/${videoId}?${embedParams.toString()}${hashSuffix}`,
        startSeconds,
        supportsCustomControls: false,
        isEmbeddable: true,
        needsServerInspection: true,
      };
    },
  },

  // 3. Google Drive
  {
    id: 'google_drive',
    label: 'Google Drive',
    priority: 90,
    matches: (url) => {
      const host = stripSubdomainPrefixes(url.hostname);
      return host === 'drive.google.com' || host === 'docs.google.com';
    },
    resolve: (url, rawInput) => {
      const host = stripSubdomainPrefixes(url.hostname);
      const pathLower = url.pathname.toLowerCase();

      if (pathLower.includes('/folders/') || pathLower.includes('/drive/u/')) {
        return buildInvalidSource(
          rawInput,
          'This is a Google Drive folder link. Open the individual video file in Drive and copy its file share link.',
          'google_drive',
          'Google Drive',
          'webpage'
        );
      }

      if (
        host === 'docs.google.com' &&
        (pathLower.includes('/document/') ||
          pathLower.includes('/spreadsheets/') ||
          pathLower.includes('/presentation/') ||
          pathLower.includes('/forms/'))
      ) {
        return buildInvalidSource(
          rawInput,
          'This Google Docs/Slides link is a document, not a playable video file.',
          'google_drive',
          'Google Drive',
          'webpage'
        );
      }

      const filePathMatch = url.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/i);
      const queryId = url.searchParams.get('id');
      const fileId =
        filePathMatch?.[1] ||
        (queryId && /^[a-zA-Z0-9_-]{10,}$/.test(queryId) ? queryId : undefined);

      if (!fileId) {
        return buildInvalidSource(
          rawInput,
          'Could not extract a Google Drive file ID. Use a file share link like https://drive.google.com/file/d/FILE_ID/view.',
          'google_drive',
          'Google Drive',
          'unknown'
        );
      }

      return {
        type: 'embed',
        provider: 'google_drive',
        providerLabel: 'Google Drive',
        playbackMethod: 'embed_iframe',
        resourceKind: 'embed',
        originalUrl: rawInput,
        normalizedUrl: `https://drive.google.com/file/d/${fileId}/view`,
        videoId: fileId,
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        supportsCustomControls: false,
        isEmbeddable: true,
        warningMessage:
          'Ensure Google Drive sharing is set to "Anyone with the link can view" so students can play this video.',
        needsServerInspection: true,
      };
    },
  },

  // 4. Dropbox
  {
    id: 'dropbox',
    label: 'Dropbox',
    priority: 88,
    matches: (url) => {
      const host = stripSubdomainPrefixes(url.hostname);
      return (
        host === 'dropbox.com' ||
        host === 'dl.dropbox.com' ||
        host === 'dl.dropboxusercontent.com'
      );
    },
    resolve: (url, rawInput) => {
      const pathLower = url.pathname.toLowerCase();

      if (pathLower.startsWith('/sh/') || pathLower.startsWith('/scl/fo/')) {
        return buildInvalidSource(
          rawInput,
          'This is a Dropbox shared folder link. Copy the share link to a specific video file instead.',
          'dropbox',
          'Dropbox',
          'webpage'
        );
      }

      if (NON_BROWSER_MEDIA_OR_ARCHIVE_RE.test(pathLower) || IMAGE_FILE_RE.test(pathLower)) {
        return {
          type: 'download',
          provider: 'dropbox',
          providerLabel: 'Dropbox Download',
          playbackMethod: 'download_only',
          resourceKind: 'download',
          originalUrl: rawInput,
          normalizedUrl: url.toString(),
          supportsCustomControls: false,
          isEmbeddable: false,
          warningMessage:
            'This Dropbox file is a downloadable archive, document, or non-browser video codec rather than a streamable MP4/WebM.',
          errorMessage:
            'Browser video playback requires MP4, WebM, or MOV. This Dropbox link points to a downloadable file.',
        };
      }

      const normalized = new URL(url.toString());
      if (normalized.hostname.toLowerCase() === 'dropbox.com') {
        normalized.hostname = 'www.dropbox.com';
      }
      normalized.searchParams.delete('dl');
      normalized.searchParams.set('raw', '1');
      const streamUrl = normalized.toString();

      return {
        type: 'direct',
        provider: 'dropbox',
        providerLabel: 'Dropbox Video',
        playbackMethod: 'direct_video',
        resourceKind: 'stream',
        originalUrl: rawInput,
        normalizedUrl: streamUrl,
        streamUrl,
        supportsCustomControls: true,
        isEmbeddable: true,
        needsServerInspection: true,
      };
    },
  },

  // 5. Loom
  {
    id: 'loom',
    label: 'Loom',
    priority: 85,
    matches: (url) => stripSubdomainPrefixes(url.hostname) === 'loom.com',
    resolve: (url, rawInput) => {
      const match = url.pathname.match(/\/(?:share|embed)\/([a-zA-Z0-9_-]{8,})/i);
      const id = match?.[1];
      if (!id) {
        return buildInvalidSource(
          rawInput,
          'Could not extract a Loom video ID. Paste a Loom share or embed link (e.g. https://www.loom.com/share/...).',
          'loom',
          'Loom',
          'webpage'
        );
      }
      return {
        type: 'embed',
        provider: 'loom',
        providerLabel: 'Loom',
        playbackMethod: 'embed_iframe',
        resourceKind: 'embed',
        originalUrl: rawInput,
        normalizedUrl: `https://www.loom.com/share/${id}`,
        videoId: id,
        embedUrl: `https://www.loom.com/embed/${id}?hide_owner=true&hide_share=true&hide_title=true`,
        supportsCustomControls: false,
        isEmbeddable: true,
        needsServerInspection: true,
      };
    },
  },

  // 6. Dailymotion
  {
    id: 'dailymotion',
    label: 'Dailymotion',
    priority: 84,
    matches: (url) => {
      const host = stripSubdomainPrefixes(url.hostname);
      return host === 'dailymotion.com' || host === 'geo.dailymotion.com' || host === 'dai.ly';
    },
    resolve: (url, rawInput) => {
      const host = stripSubdomainPrefixes(url.hostname);
      let id: string | undefined;
      if (host === 'dai.ly') {
        id = url.pathname.split('/').filter(Boolean)[0];
      } else {
        const match = url.pathname.match(/\/(?:embed\/)?video\/([a-zA-Z0-9]+)/i);
        id = match?.[1];
      }
      if (!id || id.length < 4) {
        return buildInvalidSource(
          rawInput,
          'Could not extract a Dailymotion video ID.',
          'dailymotion',
          'Dailymotion',
          'webpage'
        );
      }
      return {
        type: 'embed',
        provider: 'dailymotion',
        providerLabel: 'Dailymotion',
        playbackMethod: 'embed_iframe',
        resourceKind: 'embed',
        originalUrl: rawInput,
        normalizedUrl: `https://www.dailymotion.com/video/${id}`,
        videoId: id,
        embedUrl: `https://www.dailymotion.com/embed/video/${id}`,
        supportsCustomControls: false,
        isEmbeddable: true,
        needsServerInspection: true,
      };
    },
  },

  // 7. Wistia
  {
    id: 'wistia',
    label: 'Wistia',
    priority: 83,
    matches: (url) => {
      const host = stripSubdomainPrefixes(url.hostname);
      return host.endsWith('.wistia.com') || host === 'fast.wistia.net' || host === 'fast.wistia.com';
    },
    resolve: (url, rawInput) => {
      const mediaMatch = url.pathname.match(/\/medias\/([a-zA-Z0-9]+)/i);
      const iframeMatch = url.pathname.match(/\/embed\/(?:iframe|medias)\/([a-zA-Z0-9]+)/i);
      const id = mediaMatch?.[1] || iframeMatch?.[1];
      if (!id) {
        return buildInvalidSource(
          rawInput,
          'Could not extract a Wistia video ID from this URL.',
          'wistia',
          'Wistia',
          'webpage'
        );
      }
      return {
        type: 'embed',
        provider: 'wistia',
        providerLabel: 'Wistia',
        playbackMethod: 'embed_iframe',
        resourceKind: 'embed',
        originalUrl: rawInput,
        normalizedUrl: url.toString(),
        videoId: id,
        embedUrl: `https://fast.wistia.net/embed/iframe/${id}`,
        supportsCustomControls: false,
        isEmbeddable: true,
        needsServerInspection: true,
      };
    },
  },

  // 8. Streamable
  {
    id: 'streamable',
    label: 'Streamable',
    priority: 82,
    matches: (url) => stripSubdomainPrefixes(url.hostname) === 'streamable.com',
    resolve: (url, rawInput) => {
      const parts = url.pathname.split('/').filter(Boolean);
      const id = parts[0] === 'e' || parts[0] === 'o' ? parts[1] : parts[0];
      if (!id || !/^[a-zA-Z0-9_-]{4,}$/.test(id)) {
        return buildInvalidSource(
          rawInput,
          'Could not extract a Streamable video ID.',
          'streamable',
          'Streamable',
          'webpage'
        );
      }
      return {
        type: 'embed',
        provider: 'streamable',
        providerLabel: 'Streamable',
        playbackMethod: 'embed_iframe',
        resourceKind: 'embed',
        originalUrl: rawInput,
        normalizedUrl: `https://streamable.com/${id}`,
        videoId: id,
        embedUrl: `https://streamable.com/e/${id}`,
        supportsCustomControls: false,
        isEmbeddable: true,
        needsServerInspection: true,
      };
    },
  },

  // 9. Cloudflare Stream & Bunny Stream
  {
    id: 'cloudflare_stream',
    label: 'Cloudflare Stream',
    priority: 81,
    matches: (url) => {
      const host = stripSubdomainPrefixes(url.hostname);
      return (
        host.endsWith('.cloudflarestream.com') ||
        host === 'watch.cloudflarestream.com' ||
        host.endsWith('.videodelivery.net')
      );
    },
    resolve: (url, rawInput) => {
      if (PLAYABLE_DIRECT_VIDEO_RE.test(url.pathname)) {
        return {
          type: 'direct',
          provider: 'cloudflare_stream',
          providerLabel: 'Cloudflare Stream',
          playbackMethod: 'direct_video',
          resourceKind: 'stream',
          originalUrl: rawInput,
          normalizedUrl: url.toString(),
          streamUrl: url.toString(),
          supportsCustomControls: true,
          isEmbeddable: true,
        };
      }
      const parts = url.pathname.split('/').filter(Boolean);
      const id = parts[0];
      if (!id || id.length < 8) {
        return buildInvalidSource(
          rawInput,
          'Could not extract Cloudflare Stream video ID.',
          'cloudflare_stream',
          'Cloudflare Stream'
        );
      }
      const host = url.hostname;
      const embedUrl = url.pathname.includes('/iframe')
        ? url.toString()
        : `https://${host === 'watch.cloudflarestream.com' ? 'iframe.videodelivery.net' : host}/${id}${
            host === 'watch.cloudflarestream.com' ? '' : '/iframe'
          }`;
      return {
        type: 'embed',
        provider: 'cloudflare_stream',
        providerLabel: 'Cloudflare Stream',
        playbackMethod: 'embed_iframe',
        resourceKind: 'embed',
        originalUrl: rawInput,
        normalizedUrl: url.toString(),
        videoId: id,
        embedUrl,
        supportsCustomControls: false,
        isEmbeddable: true,
      };
    },
  },

  {
    id: 'bunny',
    label: 'Bunny Stream',
    priority: 80,
    matches: (url) => stripSubdomainPrefixes(url.hostname) === 'iframe.mediadelivery.net',
    resolve: (url, rawInput) => {
      const match = url.pathname.match(/\/(?:embed|play)\/(\d+)\/([a-zA-Z0-9-]+)/i);
      if (!match) {
        return buildInvalidSource(
          rawInput,
          'Could not extract Bunny Stream library and video ID.',
          'bunny',
          'Bunny Stream'
        );
      }
      const embedUrl = `https://iframe.mediadelivery.net/embed/${match[1]}/${match[2]}`;
      return {
        type: 'embed',
        provider: 'bunny',
        providerLabel: 'Bunny Stream',
        playbackMethod: 'embed_iframe',
        resourceKind: 'embed',
        originalUrl: rawInput,
        normalizedUrl: embedUrl,
        videoId: match[2],
        embedUrl,
        supportsCustomControls: false,
        isEmbeddable: true,
      };
    },
  },

  // 10. OneDrive / SharePoint
  {
    id: 'onedrive',
    label: 'OneDrive',
    priority: 78,
    matches: (url) => {
      const host = stripSubdomainPrefixes(url.hostname);
      return host === 'onedrive.live.com' || host === '1drv.ms' || host.endsWith('.sharepoint.com');
    },
    resolve: (url, rawInput) => {
      if (url.pathname.toLowerCase().includes('/embed')) {
        return {
          type: 'embed',
          provider: 'onedrive',
          providerLabel: 'OneDrive Embed',
          playbackMethod: 'embed_iframe',
          resourceKind: 'embed',
          originalUrl: rawInput,
          normalizedUrl: url.toString(),
          embedUrl: url.toString(),
          supportsCustomControls: false,
          isEmbeddable: true,
          needsServerInspection: true,
        };
      }
      return {
        type: 'download',
        provider: 'onedrive',
        providerLabel: 'OneDrive Link',
        playbackMethod: 'download_only',
        resourceKind: 'download',
        originalUrl: rawInput,
        normalizedUrl: url.toString(),
        supportsCustomControls: false,
        isEmbeddable: false,
        warningMessage:
          'Standard OneDrive share links cannot be embedded directly. Copy the Embed link (onedrive.live.com/embed?...) or use a downloadable link.',
        errorMessage:
          'This OneDrive share link is not an embeddable player URL. Generate an Embed URL from OneDrive Share -> Embed.',
        needsServerInspection: true,
      };
    },
  },

  // 11. Firebase Storage
  {
    id: 'firebase_storage',
    label: 'Cloud Storage Video',
    priority: 70,
    matches: (url) => {
      const host = stripSubdomainPrefixes(url.hostname);
      return host === 'firebasestorage.googleapis.com' || host.endsWith('.firebasestorage.app');
    },
    resolve: (url, rawInput) => {
      let decodedPath = url.pathname;
      try {
        decodedPath = decodeURIComponent(url.pathname);
      } catch {
        // keep raw pathname
      }
      if (NON_BROWSER_MEDIA_OR_ARCHIVE_RE.test(decodedPath) || IMAGE_FILE_RE.test(decodedPath)) {
        return {
          type: 'download',
          provider: 'firebase_storage',
          providerLabel: 'Downloadable Resource',
          playbackMethod: 'download_only',
          resourceKind: 'download',
          originalUrl: rawInput,
          normalizedUrl: url.toString(),
          supportsCustomControls: false,
          isEmbeddable: false,
          errorMessage: 'This stored file is not a browser-playable video format (MP4/WebM/MOV).',
        };
      }
      return {
        type: 'direct',
        provider: 'firebase_storage',
        providerLabel: 'Direct Video Stream',
        playbackMethod: 'direct_video',
        resourceKind: 'stream',
        originalUrl: rawInput,
        normalizedUrl: url.toString(),
        streamUrl: url.toString(),
        supportsCustomControls: true,
        isEmbeddable: true,
      };
    },
  },

  // 12. Direct Playable Video / Audio Files
  {
    id: 'direct',
    label: 'Direct Video File',
    priority: 60,
    matches: (url) => {
      const pathAndQuery = `${url.pathname}${url.search}`;
      const host = stripSubdomainPrefixes(url.hostname);
      if (
        PLAYABLE_DIRECT_VIDEO_RE.test(url.pathname) ||
        PLAYABLE_AUDIO_RE.test(url.pathname) ||
        PLAYABLE_DIRECT_VIDEO_RE.test(pathAndQuery)
      ) {
        return true;
      }
      if (KNOWN_VIDEO_CDN_HOSTS.includes(host) && !WEBPAGE_EXTENSION_RE.test(url.pathname)) {
        return true;
      }
      return false;
    },
    resolve: (url, rawInput) => ({
      type: 'direct',
      provider: 'direct',
      providerLabel: PLAYABLE_AUDIO_RE.test(url.pathname)
        ? 'Direct Audio Stream'
        : 'Direct Video Stream',
      playbackMethod: 'direct_video',
      resourceKind: 'stream',
      originalUrl: rawInput,
      normalizedUrl: url.toString(),
      streamUrl: url.toString(),
      supportsCustomControls: true,
      isEmbeddable: true,
      needsServerInspection: true,
    }),
  },

  // 13. Non-streamable Downloads / Documents / Archives
  {
    id: 'download',
    label: 'Downloadable Resource',
    priority: 50,
    matches: (url) =>
      NON_BROWSER_MEDIA_OR_ARCHIVE_RE.test(url.pathname) || IMAGE_FILE_RE.test(url.pathname),
    resolve: (url, rawInput) => ({
      type: 'download',
      provider: 'download',
      providerLabel: 'Downloadable File',
      playbackMethod: 'download_only',
      resourceKind: 'download',
      originalUrl: rawInput,
      normalizedUrl: url.toString(),
      supportsCustomControls: false,
      isEmbeddable: false,
      warningMessage:
        'This URL points to a downloadable document, archive, or unsupported codec (.avi/.mkv/.wmv) rather than a browser-streamable MP4/WebM video.',
      errorMessage:
        'This resource must be downloaded and cannot stream inline inside the video player.',
    }),
  },

  // 14. Unlisted External Embed Players (any third-party /embed/ or <iframe> URL)
  {
    id: 'external_embed',
    label: 'External Embed Player',
    priority: 40,
    matches: (url, rawInput) => {
      const wasIframeSnippet = rawInput.toLowerCase().includes('<iframe');
      const pathLower = url.pathname.toLowerCase();
      return (
        wasIframeSnippet ||
        pathLower.includes('/embed/') ||
        pathLower.includes('/player/') ||
        url.hostname.toLowerCase().startsWith('player.')
      );
    },
    resolve: (url, rawInput) => {
      const hostLabel = stripSubdomainPrefixes(url.hostname);
      return {
        type: 'embed',
        provider: 'external_embed',
        providerLabel: `Embedded Video (${hostLabel})`,
        playbackMethod: 'embed_iframe',
        resourceKind: 'embed',
        originalUrl: rawInput,
        normalizedUrl: url.toString(),
        embedUrl: url.toString(),
        supportsCustomControls: false,
        isEmbeddable: true,
        needsServerInspection: true,
      };
    },
  },
];

const CUSTOM_ADAPTERS: VideoProviderAdapter[] = [];

/**
 * Registers an additional video provider adapter dynamically without modifying core parser logic.
 */
export function registerVideoProviderAdapter(adapter: VideoProviderAdapter): void {
  const existingIdx = CUSTOM_ADAPTERS.findIndex((a) => a.id === adapter.id);
  if (existingIdx >= 0) {
    CUSTOM_ADAPTERS[existingIdx] = adapter;
  } else {
    CUSTOM_ADAPTERS.push(adapter);
  }
}

export function getRegisteredVideoProviders(): readonly VideoProviderAdapter[] {
  return [...CUSTOM_ADAPTERS, ...BUILTIN_ADAPTERS].sort((a, b) => b.priority - a.priority);
}

/**
 * Parses any pasted URL or iframe embed snippet using the extensible provider registry
 * and optional verified Firestore metadata. Never blindly assumes arbitrary URLs are playable video streams.
 */
export function parseVideoSource(
  rawUrl?: string | null,
  savedMetadata?: DetectedVideoMetadata | null
): ParsedVideoSource {
  if (!rawUrl || !rawUrl.trim()) {
    return {
      type: 'none',
      provider: 'none',
      providerLabel: 'No Video Attached',
      playbackMethod: 'none',
      resourceKind: 'unknown',
      originalUrl: '',
      normalizedUrl: '',
      supportsCustomControls: false,
      isEmbeddable: false,
    };
  }

  const cleaned = extractUrlFromInput(rawUrl);

  // Relative local media paths (e.g. /videos/intro.mp4)
  if (cleaned.startsWith('/')) {
    if (PLAYABLE_DIRECT_VIDEO_RE.test(cleaned) || PLAYABLE_AUDIO_RE.test(cleaned)) {
      return {
        type: 'direct',
        provider: 'direct',
        providerLabel: 'Local Video Asset',
        playbackMethod: 'direct_video',
        resourceKind: 'stream',
        originalUrl: cleaned,
        normalizedUrl: cleaned,
        streamUrl: cleaned,
        supportsCustomControls: true,
        isEmbeddable: true,
      };
    }
    if (NON_BROWSER_MEDIA_OR_ARCHIVE_RE.test(cleaned)) {
      return {
        type: 'download',
        provider: 'download',
        providerLabel: 'Downloadable Resource',
        playbackMethod: 'download_only',
        resourceKind: 'download',
        originalUrl: cleaned,
        normalizedUrl: cleaned,
        supportsCustomControls: false,
        isEmbeddable: false,
        errorMessage: 'This relative file path is not a streamable MP4/WebM video.',
      };
    }
    return buildInvalidSource(
      cleaned,
      'Relative path does not point to a recognized video file (.mp4, .webm, .mov).',
      'unknown',
      'Invalid Path'
    );
  }

  // Bare 11-char YouTube ID support
  if (/^[a-zA-Z0-9_-]{11}$/.test(cleaned)) {
    const ytAdapter = BUILTIN_ADAPTERS.find((a) => a.id === 'youtube');
    if (ytAdapter) {
      const resolved = ytAdapter.resolve(new URL(`https://www.youtube.com/watch?v=${cleaned}`), cleaned);
      if (resolved) return resolved;
    }
  }

  const { url, protocolError } = tryParseHttpUrl(cleaned);
  if (!url) {
    return buildInvalidSource(
      cleaned,
      protocolError ||
        'Invalid video URL. Paste a complete link starting with https:// (YouTube, Vimeo, Google Drive, Dropbox, Loom, or a direct MP4/WebM URL).'
    );
  }

  const adapters = getRegisteredVideoProviders();
  for (const adapter of adapters) {
    if (adapter.matches(url, cleaned)) {
      const resolved = adapter.resolve(url, cleaned);
      if (resolved) {
        if (
          savedMetadata &&
          savedMetadata.normalizedUrl === resolved.normalizedUrl &&
          savedMetadata.thumbnailUrl &&
          !resolved.thumbnailUrl
        ) {
          resolved.thumbnailUrl = savedMetadata.thumbnailUrl;
        }
        return resolved;
      }
    }
  }

  // Respect server-verified metadata for extensionless CDN URLs or custom embed hosts
  if (
    savedMetadata &&
    (savedMetadata.normalizedUrl === url.toString() || savedMetadata.normalizedUrl === cleaned) &&
    savedMetadata.accessible !== false
  ) {
    if (savedMetadata.playbackMethod === 'direct_video') {
      return {
        type: 'direct',
        provider: savedMetadata.provider || 'direct',
        providerLabel: savedMetadata.providerLabel || 'Verified Video Stream',
        playbackMethod: 'direct_video',
        resourceKind: savedMetadata.resourceKind || 'stream',
        originalUrl: cleaned,
        normalizedUrl: savedMetadata.normalizedUrl,
        streamUrl: savedMetadata.streamUrl || savedMetadata.normalizedUrl,
        thumbnailUrl: savedMetadata.thumbnailUrl,
        supportsCustomControls: true,
        isEmbeddable: true,
      };
    }
    if (savedMetadata.playbackMethod === 'embed_iframe' && savedMetadata.embedUrl) {
      return {
        type: 'embed',
        provider: savedMetadata.provider || 'external_embed',
        providerLabel: savedMetadata.providerLabel || 'Verified Embedded Video',
        playbackMethod: 'embed_iframe',
        resourceKind: 'embed',
        originalUrl: cleaned,
        normalizedUrl: savedMetadata.normalizedUrl,
        embedUrl: savedMetadata.embedUrl,
        videoId: savedMetadata.videoId,
        thumbnailUrl: savedMetadata.thumbnailUrl,
        supportsCustomControls: false,
        isEmbeddable: savedMetadata.isEmbeddable,
      };
    }
  }

  // Reject clear web pages rather than guessing they are video streams
  if (WEBPAGE_EXTENSION_RE.test(url.pathname) || url.pathname === '/' || url.pathname === '') {
    return buildInvalidSource(
      cleaned,
      'This URL points to a regular web page rather than a video file or supported video platform.',
      'unknown',
      'Web Page (Not Video)',
      'webpage'
    );
  }

  // Ambiguous extensionless URL on an unrecognized host
  return {
    type: 'invalid',
    provider: 'unknown',
    providerLabel: 'Unverified External URL',
    playbackMethod: 'invalid',
    resourceKind: 'unknown',
    originalUrl: cleaned,
    normalizedUrl: url.toString(),
    supportsCustomControls: false,
    isEmbeddable: false,
    needsServerInspection: true,
    errorMessage:
      'Could not confirm this is a playable video or supported hosting link. Click "Verify Link" to test whether it returns a video stream, or paste an embed / direct .mp4 link.',
  };
}

export function isPlayableVideoSource(source: ParsedVideoSource): boolean {
  return (
    source.playbackMethod === 'youtube_api' ||
    source.playbackMethod === 'direct_video' ||
    source.playbackMethod === 'embed_iframe'
  );
}

export function toStoredVideoMetadata(
  source: ParsedVideoSource,
  inspection?: VideoInspectionResponse | null
): DetectedVideoMetadata | undefined {
  if (source.playbackMethod === 'none') return undefined;

  const mergedProvider = inspection?.provider || source.provider;
  const mergedLabel = inspection?.providerLabel || source.providerLabel;
  const mergedMethod = inspection?.playbackMethod || source.playbackMethod;
  const mergedKind = inspection?.resourceKind || source.resourceKind;
  const mergedNormalized = inspection?.normalizedUrl || source.normalizedUrl || source.originalUrl;

  return {
    provider: mergedProvider,
    providerLabel: mergedLabel,
    playbackMethod: mergedMethod,
    resourceKind: mergedKind,
    normalizedUrl: mergedNormalized,
    ...(inspection?.videoId || source.videoId ? { videoId: inspection?.videoId || source.videoId } : {}),
    ...(inspection?.embedUrl || source.embedUrl ? { embedUrl: inspection?.embedUrl || source.embedUrl } : {}),
    ...(inspection?.streamUrl || source.streamUrl
      ? { streamUrl: inspection?.streamUrl || source.streamUrl }
      : {}),
    ...(inspection?.resolvedThumbnail || source.thumbnailUrl
      ? { thumbnailUrl: inspection?.resolvedThumbnail || source.thumbnailUrl }
      : {}),
    isEmbeddable: inspection ? inspection.embeddable : source.isEmbeddable,
    supportsCustomControls:
      mergedMethod === 'youtube_api' || mergedMethod === 'direct_video',
    ...(inspection?.errorMessage || source.errorMessage || inspection?.warningMessage || source.warningMessage
      ? {
          statusMessage:
            inspection?.errorMessage ||
            source.errorMessage ||
            inspection?.warningMessage ||
            source.warningMessage,
        }
      : {}),
    ...(inspection
      ? {
          validatedAt: new Date().toISOString(),
          accessible: inspection.accessible,
          ...(inspection.contentType ? { contentType: inspection.contentType } : {}),
        }
      : {}),
  };
}

const NEXT_IMAGE_CONFIGURED_HOSTS = new Set([
  'picsum.photos',
  'i.ytimg.com',
  'img.youtube.com',
  'i.vimeocdn.com',
  'vumbnail.com',
  'cdn.loom.com',
  's1.dmcdn.net',
  's2.dmcdn.net',
  'www.dailymotion.com',
  'embed-ssl.wistia.com',
  'fast.wistia.com',
  'cf-images.streamable.com',
  'cdn-cf-east.streamable.com',
  'lh3.googleusercontent.com',
]);

/**
 * Ensures we never pass an unconfigured external thumbnail host to Next.js <Image>.
 */
export function isConfiguredNextImageUrl(src?: string | null): boolean {
  if (!src) return false;
  if (src.startsWith('/')) return true;
  try {
    const parsed = new URL(src);
    return parsed.protocol === 'https:' && NEXT_IMAGE_CONFIGURED_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}
