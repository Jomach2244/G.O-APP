import { parseVideoSource } from './videoUtils';

/**
 * Normalizes a video source URL or uploaded file signature into a canonical string
 * so duplicate or unchanged videos are reliably detected.
 */
export function normalizeCanonicalVideoSource(rawUrl?: string | null): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';

  const parsed = parseVideoSource(trimmed);
  if (parsed.videoId && parsed.provider !== 'unknown') {
    return `${parsed.provider}:${parsed.videoId}`;
  }
  if (parsed.normalizedUrl) {
    return parsed.normalizedUrl;
  }

  return trimmed;
}

/**
 * Deterministic 64-bit FNV-1a-style string hash safe for both browser and server runtimes.
 */
export function computeVideoVersionHash(params: {
  videoUrl?: string | null;
  targetAudienceLevel?: string | null;
  fileSignature?: string | null;
}): string {
  const canonicalSource = params.fileSignature
    ? `file:${params.fileSignature}`
    : normalizeCanonicalVideoSource(params.videoUrl);

  const normalizedLevel = (params.targetAudienceLevel || 'General').trim().toLowerCase();
  if (!canonicalSource) return '';

  const input = `${canonicalSource}::${normalizedLevel}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `v-${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}`;
}
