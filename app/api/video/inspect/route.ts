import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { AdminAuthError, verifyAdminRequest } from '@/lib/server/verifyAdminToken';
import { assertSafePublicHttpUrl, safeFetchPublicUrl } from '@/lib/server/urlSafety';
import { parseVideoSource, VideoInspectionResponse } from '@/lib/videoUtils';

export const runtime = 'nodejs';
export const maxDuration = 30;

interface OEmbedJson {
  title?: string;
  thumbnail_url?: string;
  duration?: number;
  author_name?: string;
}

function buildResult(
  base: ReturnType<typeof parseVideoSource>,
  overrides: Partial<VideoInspectionResponse>
): VideoInspectionResponse {
  return {
    ok: overrides.ok ?? true,
    accessible: overrides.accessible ?? true,
    embeddable: overrides.embeddable ?? base.isEmbeddable,
    provider: overrides.provider ?? base.provider,
    providerLabel: overrides.providerLabel ?? base.providerLabel,
    playbackMethod: overrides.playbackMethod ?? base.playbackMethod,
    resourceKind: overrides.resourceKind ?? base.resourceKind,
    normalizedUrl: overrides.normalizedUrl ?? (base.normalizedUrl || base.originalUrl),
    embedUrl: overrides.embedUrl ?? base.embedUrl,
    streamUrl: overrides.streamUrl ?? base.streamUrl,
    videoId: overrides.videoId ?? base.videoId,
    resolvedTitle: overrides.resolvedTitle,
    resolvedThumbnail: overrides.resolvedThumbnail ?? base.thumbnailUrl,
    durationSeconds: overrides.durationSeconds,
    contentType: overrides.contentType,
    warningMessage: overrides.warningMessage ?? base.warningMessage,
    errorMessage: overrides.errorMessage ?? base.errorMessage,
  };
}

function isFramingBlocked(headers: Headers): string | null {
  const xfo = (headers.get('x-frame-options') || '').trim().toLowerCase();
  if (xfo === 'deny' || xfo === 'sameorigin') {
    return `Host blocks embedding with X-Frame-Options: ${xfo.toUpperCase()}.`;
  }
  const csp = (headers.get('content-security-policy') || '').toLowerCase();
  const frameAncestorsMatch = csp.match(/frame-ancestors\s+([^;]+)/i);
  if (frameAncestorsMatch?.[1]) {
    const directives = frameAncestorsMatch[1].trim();
    if (directives === "'none'" || directives === "'self'") {
      return 'Host Content-Security-Policy forbids embedding on external websites.';
    }
  }
  return null;
}

async function fetchOEmbed(endpoint: string): Promise<{ status: number; data: OEmbedJson | null }> {
  const res = await safeFetchPublicUrl(endpoint, {
    timeoutMs: 10000,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    return { status: res.status, data: null };
  }
  try {
    const data = (await res.json()) as OEmbedJson;
    return { status: res.status, data };
  } catch {
    return { status: res.status, data: null };
  }
}

export async function POST(req: NextRequest) {
  try {
    await verifyAdminRequest(req);

    const body = (await req.json()) as { url?: string };
    const rawUrl = (body?.url || '').trim();
    const parsed = parseVideoSource(rawUrl);

    if (parsed.playbackMethod === 'none') {
      return NextResponse.json(
        buildResult(parsed, {
          ok: false,
          accessible: false,
          embeddable: false,
          errorMessage: 'No video URL provided.',
        })
      );
    }

    if (parsed.playbackMethod === 'invalid' && !parsed.needsServerInspection) {
      return NextResponse.json(
        buildResult(parsed, {
          ok: false,
          accessible: false,
          embeddable: false,
        })
      );
    }

    // Local relative path check under /public
    if (parsed.originalUrl.startsWith('/')) {
      const publicRoot = path.resolve(process.cwd(), 'public');
      const relativeClean = parsed.originalUrl.split('?')[0].replace(/^\/+/, '');
      const fullPath = path.resolve(publicRoot, relativeClean);
      if (!fullPath.startsWith(publicRoot + path.sep)) {
        return NextResponse.json(
          buildResult(parsed, {
            ok: false,
            accessible: false,
            embeddable: false,
            playbackMethod: 'invalid',
            errorMessage: 'Invalid relative media path.',
          })
        );
      }
      try {
        await fs.access(fullPath);
        return NextResponse.json(buildResult(parsed, { ok: true, accessible: true }));
      } catch {
        return NextResponse.json(
          buildResult(parsed, {
            ok: false,
            accessible: false,
            embeddable: false,
            playbackMethod: 'invalid',
            errorMessage: `Local asset "${parsed.originalUrl}" was not found in public files.`,
          })
        );
      }
    }

    const inspectTarget = parsed.streamUrl || parsed.normalizedUrl || parsed.originalUrl;
    await assertSafePublicHttpUrl(inspectTarget);

    // 1. YouTube oEmbed check (detects private, deleted, and embed-disabled videos)
    if (parsed.provider === 'youtube') {
      const { status, data } = await fetchOEmbed(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.normalizedUrl)}&format=json`
      );
      if (status === 200 && data) {
        return NextResponse.json(
          buildResult(parsed, {
            ok: true,
            accessible: true,
            embeddable: true,
            resolvedTitle: data.title,
            resolvedThumbnail: data.thumbnail_url || parsed.thumbnailUrl,
          })
        );
      }
      if (status === 401 || status === 403) {
        return NextResponse.json(
          buildResult(parsed, {
            ok: false,
            accessible: true,
            embeddable: false,
            playbackMethod: 'invalid',
            errorMessage:
              'YouTube video owner disabled embedding on external websites (HTTP 401/403). Enable "Allow embedding" in YouTube Studio or use another video.',
          })
        );
      }
      return NextResponse.json(
        buildResult(parsed, {
          ok: false,
          accessible: false,
          embeddable: false,
          playbackMethod: 'invalid',
          errorMessage:
            'YouTube video was not found or is set to Private. Set visibility to Unlisted or Public.',
        })
      );
    }

    // 2. Vimeo oEmbed check (detects private, domain-locked, or missing hash)
    if (parsed.provider === 'vimeo') {
      const { status, data } = await fetchOEmbed(
        `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(parsed.normalizedUrl)}`
      );
      if (status === 200 && data) {
        return NextResponse.json(
          buildResult(parsed, {
            ok: true,
            accessible: true,
            embeddable: true,
            resolvedTitle: data.title,
            resolvedThumbnail: data.thumbnail_url,
            durationSeconds: typeof data.duration === 'number' ? data.duration : undefined,
          })
        );
      }
      if (status === 403) {
        return NextResponse.json(
          buildResult(parsed, {
            ok: false,
            accessible: false,
            embeddable: false,
            playbackMethod: 'invalid',
            errorMessage:
              'This Vimeo video is private, password-protected, or restricted from embedding on this domain (HTTP 403).',
          })
        );
      }
      return NextResponse.json(
        buildResult(parsed, {
          ok: false,
          accessible: false,
          embeddable: false,
          playbackMethod: 'invalid',
          errorMessage:
            'Vimeo video could not be found (HTTP 404). If it is Unlisted, paste the full link including its privacy hash.',
        })
      );
    }

    // 3. Loom / Dailymotion / Wistia / Streamable oEmbed checks
    const oembedEndpointMap: Record<string, string> = {
      loom: `https://www.loom.com/v1/oembed?url=${encodeURIComponent(parsed.normalizedUrl)}`,
      dailymotion: `https://www.dailymotion.com/services/oembed?url=${encodeURIComponent(parsed.normalizedUrl)}`,
      wistia: `https://fast.wistia.com/oembed?url=${encodeURIComponent(parsed.normalizedUrl)}`,
      streamable: `https://api.streamable.com/oembed.json?url=${encodeURIComponent(parsed.normalizedUrl)}`,
    };
    if (oembedEndpointMap[parsed.provider]) {
      const { status, data } = await fetchOEmbed(oembedEndpointMap[parsed.provider]);
      if (status === 200 && data) {
        return NextResponse.json(
          buildResult(parsed, {
            ok: true,
            accessible: true,
            embeddable: true,
            resolvedTitle: data.title,
            resolvedThumbnail: data.thumbnail_url,
            durationSeconds: typeof data.duration === 'number' ? data.duration : undefined,
          })
        );
      }
      if (status === 401 || status === 403) {
        return NextResponse.json(
          buildResult(parsed, {
            ok: false,
            accessible: false,
            embeddable: false,
            playbackMethod: 'invalid',
            errorMessage: `${parsed.providerLabel} video is private or restricted from embedding (HTTP ${status}).`,
          })
        );
      }
      if (status === 404) {
        return NextResponse.json(
          buildResult(parsed, {
            ok: false,
            accessible: false,
            embeddable: false,
            playbackMethod: 'invalid',
            errorMessage: `${parsed.providerLabel} video was not found (HTTP 404).`,
          })
        );
      }
    }

    // 4. Google Drive public availability check on /preview endpoint
    if (parsed.provider === 'google_drive' && parsed.embedUrl) {
      const driveRes = await safeFetchPublicUrl(parsed.embedUrl, {
        method: 'GET',
        timeoutMs: 12000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; EducationalLinkValidator/1.0)',
        },
      });
      if (driveRes.status === 401 || driveRes.status === 403) {
        return NextResponse.json(
          buildResult(parsed, {
            ok: false,
            accessible: false,
            embeddable: false,
            playbackMethod: 'invalid',
            errorMessage:
              'Google Drive denied access (HTTP 403). Change sharing permissions to "Anyone with the link can view".',
          })
        );
      }
      if (driveRes.status === 404) {
        return NextResponse.json(
          buildResult(parsed, {
            ok: false,
            accessible: false,
            embeddable: false,
            playbackMethod: 'invalid',
            errorMessage: 'Google Drive file not found or moved to trash (HTTP 404).',
          })
        );
      }

      const bodyPreview = (await driveRes.text()).slice(0, 14000).toLowerCase();
      if (
        bodyPreview.includes('servicelogin') ||
        bodyPreview.includes('you need access') ||
        bodyPreview.includes('request access') ||
        bodyPreview.includes('<title>google drive: sign-in')
      ) {
        return NextResponse.json(
          buildResult(parsed, {
            ok: false,
            accessible: false,
            embeddable: false,
            playbackMethod: 'invalid',
            errorMessage:
              'This Google Drive file is private and asks viewers to sign in or request access. Set sharing to "Anyone with the link can view".',
          })
        );
      }

      return NextResponse.json(
        buildResult(parsed, {
          ok: true,
          accessible: true,
          embeddable: true,
          warningMessage:
            'Google Drive preview verified. Keep sharing set to "Anyone with the link can view".',
        })
      );
    }

    // 5. Direct streams (Dropbox raw=1, Firebase Storage, MP4/WebM/MOV CDN, Custom Embeds, or Unverified URLs)
    let probeRes = await safeFetchPublicUrl(inspectTarget, {
      method: 'HEAD',
      timeoutMs: 12000,
    });
    if (probeRes.status === 405 || probeRes.status === 403 || probeRes.status === 501) {
      probeRes = await safeFetchPublicUrl(inspectTarget, {
        method: 'GET',
        timeoutMs: 12000,
        headers: { Range: 'bytes=0-2047' },
      });
    }

    if (probeRes.status === 401 || probeRes.status === 403) {
      return NextResponse.json(
        buildResult(parsed, {
          ok: false,
          accessible: false,
          embeddable: false,
          playbackMethod: 'invalid',
          errorMessage: `Remote host denied access (HTTP ${probeRes.status}). Verify the video link is public.`,
        })
      );
    }
    if (probeRes.status === 404) {
      return NextResponse.json(
        buildResult(parsed, {
          ok: false,
          accessible: false,
          embeddable: false,
          playbackMethod: 'invalid',
          errorMessage: 'Video link returned HTTP 404 (File Not Found).',
        })
      );
    }
    if (!probeRes.ok) {
      return NextResponse.json(
        buildResult(parsed, {
          ok: false,
          accessible: false,
          embeddable: false,
          playbackMethod: 'invalid',
          errorMessage: `Video server returned HTTP ${probeRes.status}.`,
        })
      );
    }

    const contentType = (probeRes.headers.get('content-type') || '')
      .split(';')[0]
      .trim()
      .toLowerCase();
    const contentDisp = (probeRes.headers.get('content-disposition') || '').toLowerCase();

    if (contentType.startsWith('video/') || contentType.startsWith('audio/')) {
      return NextResponse.json(
        buildResult(parsed, {
          ok: true,
          accessible: true,
          embeddable: true,
          provider: parsed.provider === 'unknown' ? 'direct' : parsed.provider,
          providerLabel:
            parsed.provider === 'unknown' ? 'Direct Video Stream' : parsed.providerLabel,
          playbackMethod: 'direct_video',
          resourceKind: 'stream',
          streamUrl: inspectTarget,
          contentType,
          errorMessage: undefined,
        })
      );
    }

    if (
      contentType === 'application/vnd.apple.mpegurl' ||
      contentType === 'application/x-mpegurl'
    ) {
      return NextResponse.json(
        buildResult(parsed, {
          ok: true,
          accessible: true,
          embeddable: true,
          provider: parsed.provider === 'unknown' ? 'direct' : parsed.provider,
          providerLabel: 'HLS Video Stream',
          playbackMethod: 'direct_video',
          resourceKind: 'stream',
          streamUrl: inspectTarget,
          contentType,
          warningMessage:
            'HLS (.m3u8) streams work natively on Safari/iOS. Upload or link MP4/WebM for universal browser playback.',
          errorMessage: undefined,
        })
      );
    }

    if (contentType === 'application/octet-stream') {
      if (parsed.playbackMethod === 'direct_video') {
        return NextResponse.json(
          buildResult(parsed, {
            ok: true,
            accessible: true,
            embeddable: true,
            contentType,
          })
        );
      }
      return NextResponse.json(
        buildResult(parsed, {
          ok: true,
          accessible: true,
          embeddable: false,
          playbackMethod: 'download_only',
          resourceKind: 'download',
          contentType,
          warningMessage:
            'The server serves this file as a generic binary download (application/octet-stream) rather than a browser-playable video stream.',
          errorMessage: undefined,
        })
      );
    }

    if (contentType.includes('text/html')) {
      if (parsed.playbackMethod === 'embed_iframe') {
        const frameError = isFramingBlocked(probeRes.headers);
        if (frameError) {
          return NextResponse.json(
            buildResult(parsed, {
              ok: false,
              accessible: true,
              embeddable: false,
              playbackMethod: 'invalid',
              contentType,
              errorMessage: frameError,
            })
          );
        }
        return NextResponse.json(
          buildResult(parsed, {
            ok: true,
            accessible: true,
            embeddable: true,
            contentType,
          })
        );
      }

      if (parsed.provider === 'dropbox') {
        return NextResponse.json(
          buildResult(parsed, {
            ok: false,
            accessible: false,
            embeddable: false,
            playbackMethod: 'invalid',
            resourceKind: 'webpage',
            contentType,
            errorMessage:
              'Dropbox returned an HTML page instead of a raw video stream. Verify the shared file is public and not deleted.',
          })
        );
      }

      return NextResponse.json(
        buildResult(parsed, {
          ok: false,
          accessible: false,
          embeddable: false,
          playbackMethod: 'invalid',
          resourceKind: 'webpage',
          contentType,
          errorMessage:
            'This URL returned an HTML web page rather than a direct video file or supported embed player.',
        })
      );
    }

    if (
      contentDisp.includes('attachment') ||
      contentType.includes('pdf') ||
      contentType.includes('zip')
    ) {
      return NextResponse.json(
        buildResult(parsed, {
          ok: true,
          accessible: true,
          embeddable: false,
          playbackMethod: 'download_only',
          resourceKind: 'download',
          contentType,
          warningMessage: `Detected downloadable resource (${contentType || 'attachment'}) rather than an inline video stream.`,
          errorMessage: undefined,
        })
      );
    }

    return NextResponse.json(
      buildResult(parsed, {
        ok: parsed.playbackMethod !== 'invalid',
        accessible: true,
        embeddable: parsed.isEmbeddable,
        contentType: contentType || undefined,
      })
    );
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ ok: false, errorMessage: err.message }, { status: err.status });
    }
    const msg = err instanceof Error ? err.message : 'Unable to inspect remote video link.';
    return NextResponse.json(
      {
        ok: false,
        accessible: false,
        embeddable: false,
        provider: 'unknown',
        providerLabel: 'Inspection Failed',
        playbackMethod: 'invalid',
        resourceKind: 'unknown',
        normalizedUrl: '',
        errorMessage: msg,
      },
      { status: 422 }
    );
  }
}
