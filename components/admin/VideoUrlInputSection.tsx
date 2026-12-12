'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Play,
  RefreshCw,
  Video,
  Youtube,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import type { DetectedVideoMetadata } from '@/lib/types';
import {
  extractUrlFromInput,
  isConfiguredNextImageUrl,
  isPlayableVideoSource,
  parseVideoSource,
  toStoredVideoMetadata,
  VideoInspectionResponse,
} from '@/lib/videoUtils';
import LessonVideoPlayer from '@/components/LessonVideoPlayer';

interface VideoUrlInputSectionProps {
  value: string;
  onChange: (nextUrl: string) => void;
  videoMetadata?: DetectedVideoMetadata;
  onChangeVideoMetadata: (meta: DetectedVideoMetadata | undefined) => void;
  titleForPreview?: string;
  label?: string;
  placeholder?: string;
  currentThumbnail?: string;
  onSuggestThumbnail?: (thumbUrl: string) => void;
  onSuggestDuration?: (minutes: number) => void;
  addToast?: (type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string) => void;
  compact?: boolean;
}

export default function VideoUrlInputSection({
  value,
  onChange,
  videoMetadata,
  onChangeVideoMetadata,
  titleForPreview,
  label = 'Video Link or Embed URL',
  placeholder = 'Paste YouTube, Vimeo, Google Drive, Dropbox, Loom, or direct MP4/WebM link (or <iframe>)...',
  currentThumbnail,
  onSuggestThumbnail,
  onSuggestDuration,
  addToast,
  compact = false,
}: VideoUrlInputSectionProps) {
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectionError, setInspectionError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const lastInspectedValueRef = useRef<string>('');
  const latestValueRef = useRef<string>(value);
  const onChangeMetaRef = useRef(onChangeVideoMetadata);
  const onSuggestThumbRef = useRef(onSuggestThumbnail);
  const onSuggestDurRef = useRef(onSuggestDuration);
  const currentThumbRef = useRef(currentThumbnail);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  useEffect(() => {
    onChangeMetaRef.current = onChangeVideoMetadata;
    onSuggestThumbRef.current = onSuggestThumbnail;
    onSuggestDurRef.current = onSuggestDuration;
    currentThumbRef.current = currentThumbnail;
  }, [onChangeVideoMetadata, onSuggestThumbnail, onSuggestDuration, currentThumbnail]);

  const parsed = useMemo(
    () => parseVideoSource(value, videoMetadata),
    [value, videoMetadata]
  );

  const runServerInspection = useCallback(
    async (rawTarget: string, manualTrigger: boolean) => {
      const cleaned = extractUrlFromInput(rawTarget);
      if (!cleaned) return;

      const fbUser = auth.currentUser;
      if (!fbUser) {
        if (manualTrigger) {
          addToast?.('error', 'Sign In Required', 'Please sign in as an administrator to verify links.');
        }
        return;
      }

      setIsInspecting(true);
      setInspectionError(null);
      lastInspectedValueRef.current = cleaned;

      try {
        const idToken = await fbUser.getIdToken();
        const res = await fetch('/api/video/inspect', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ url: rawTarget }),
        });

        // Ignore response if user already changed the input field while waiting
        if (extractUrlFromInput(latestValueRef.current) !== cleaned) {
          return;
        }

        const data = (await res.json()) as VideoInspectionResponse;
        const freshParsed = parseVideoSource(rawTarget);
        const stored = toStoredVideoMetadata(freshParsed, data);
        onChangeMetaRef.current(stored);

        if (!data.ok || !data.accessible) {
          const msg = data.errorMessage || 'Remote video link could not be verified.';
          setInspectionError(msg);
          if (manualTrigger) {
            addToast?.('error', 'Link Verification Failed', msg);
          }
          return;
        }

        if (
          data.resolvedThumbnail &&
          isConfiguredNextImageUrl(data.resolvedThumbnail) &&
          onSuggestThumbRef.current &&
          (!currentThumbRef.current || currentThumbRef.current.startsWith('/images/'))
        ) {
          onSuggestThumbRef.current(data.resolvedThumbnail);
        }

        if (
          typeof data.durationSeconds === 'number' &&
          data.durationSeconds > 0 &&
          onSuggestDurRef.current
        ) {
          const mins = Math.max(1, Math.round(data.durationSeconds / 60));
          onSuggestDurRef.current(mins);
        }

        if (manualTrigger) {
          addToast?.(
            data.warningMessage ? 'warning' : 'success',
            `${data.providerLabel} Verified`,
            data.warningMessage || 'Video link is accessible and configured for playback.'
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach link inspection service.';
        setInspectionError(msg);
        if (manualTrigger) {
          addToast?.('error', 'Verification Error', msg);
        }
      } finally {
        setIsInspecting(false);
      }
    },
    [addToast]
  );

  // Automatic debounced link inspection when admin pastes or edits a URL
  useEffect(() => {
    const trimmed = value.trim();
    if (!trimmed) {
      setInspectionError(null);
      return;
    }

    const cleaned = extractUrlFromInput(trimmed);
    const baseParsed = parseVideoSource(trimmed, videoMetadata);

    if (baseParsed.playbackMethod === 'invalid' && !baseParsed.needsServerInspection) {
      return;
    }

    if (lastInspectedValueRef.current === cleaned) {
      return;
    }

    if (
      videoMetadata?.validatedAt &&
      (videoMetadata.normalizedUrl === baseParsed.normalizedUrl ||
        videoMetadata.normalizedUrl === cleaned)
    ) {
      lastInspectedValueRef.current = cleaned;
      return;
    }

    const timer = window.setTimeout(() => {
      void runServerInspection(trimmed, false);
    }, 700);

    return () => window.clearTimeout(timer);
  }, [value, videoMetadata, runServerInspection]);

  const handleInputChange = (nextVal: string) => {
    setShowPreview(false);
    setInspectionError(null);
    lastInspectedValueRef.current = '';
    onChange(nextVal);
    onChangeVideoMetadata(undefined);
  };

  const isBlockedByInspection = Boolean(
    inspectionError ||
      (videoMetadata?.validatedAt && videoMetadata.accessible === false)
  );
  const isVerifiedOk = Boolean(
    !isBlockedByInspection &&
      videoMetadata?.validatedAt &&
      videoMetadata.accessible !== false
  );

  const effectiveError =
    inspectionError ||
    (videoMetadata?.accessible === false ? videoMetadata.statusMessage : undefined) ||
    parsed.errorMessage;

  const effectiveWarning =
    (!isBlockedByInspection && videoMetadata?.statusMessage && parsed.playbackMethod !== 'invalid'
      ? videoMetadata.statusMessage
      : undefined) || parsed.warningMessage;

  const previewThumb =
    videoMetadata?.thumbnailUrl || parsed.thumbnailUrl;
  const canRenderThumb = isConfiguredNextImageUrl(previewThumb);

  const playbackLabel =
    parsed.playbackMethod === 'youtube_api'
      ? 'Custom Interactive Player'
      : parsed.playbackMethod === 'direct_video'
      ? 'Custom HTML5 Stream'
      : parsed.playbackMethod === 'embed_iframe'
      ? 'Embedded IFrame Player'
      : parsed.playbackMethod === 'download_only'
      ? 'Downloadable Resource'
      : 'Needs Valid Video Source';

  const canPreview =
    !isBlockedByInspection &&
    (isPlayableVideoSource(parsed) || parsed.playbackMethod === 'download_only');

  return (
    <div className="space-y-2.5">
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] text-xs">
            {label}
          </label>
          <span className="text-[10px] font-semibold text-[#6B607C] dark:text-[#A79BBF]">
            YouTube · Vimeo · Drive · Dropbox · Loom · MP4/WebM · Embed
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={value}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder={placeholder}
            className="flex-1 px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-xs text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#A79BBF] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
          />

          {value.trim() !== '' && (
            <button
              type="button"
              disabled={isInspecting}
              onClick={() => void runServerInspection(value, true)}
              className="px-3 py-2.5 bg-white dark:bg-[#221C36] hover:bg-[#EDE9FE] dark:hover:bg-[#2E1F5E] text-[#6D28D9] dark:text-[#C4B5FD] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isInspecting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Checking...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Verify Link</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Live Multi-Provider Detection Card */}
      {value.trim() !== '' && (
        <div
          className={`rounded-2xl border p-3 space-y-2.5 ${
            isBlockedByInspection || parsed.playbackMethod === 'invalid'
              ? 'bg-rose-50/80 dark:bg-[#881337]/25 border-rose-200 dark:border-rose-500/40'
              : parsed.playbackMethod === 'download_only'
              ? 'bg-amber-50/70 dark:bg-[#78350F]/25 border-amber-200 dark:border-amber-500/40'
              : 'bg-[#F6F4FB] dark:bg-[#221C36] border-[#E4DFEF] dark:border-[#2E2646]'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {canRenderThumb && previewThumb ? (
                <div className="relative w-16 h-10 rounded-lg overflow-hidden bg-black shrink-0 border border-[#E4DFEF] dark:border-[#3D325B]">
                  <Image
                    src={previewThumb}
                    alt={parsed.providerLabel}
                    fill
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B] flex items-center justify-center shrink-0">
                  {parsed.provider === 'youtube' ? (
                    <Youtube className="w-4.5 h-4.5 text-[#E11D48] dark:text-[#FDA4AF]" />
                  ) : parsed.playbackMethod === 'direct_video' ? (
                    <Video className="w-4.5 h-4.5 text-[#0284C7] dark:text-[#7DD3FC]" />
                  ) : parsed.playbackMethod === 'embed_iframe' ? (
                    <Globe className="w-4.5 h-4.5 text-[#6D28D9] dark:text-[#C4B5FD]" />
                  ) : parsed.playbackMethod === 'download_only' ? (
                    <Download className="w-4.5 h-4.5 text-amber-600 dark:text-amber-300" />
                  ) : (
                    <Link2 className="w-4.5 h-4.5 text-rose-600 dark:text-rose-300" />
                  )}
                </div>
              )}

              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold text-xs text-[#1E162B] dark:text-[#F4F1FA]">
                    {parsed.providerLabel}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B] text-[10px] font-bold text-[#6B607C] dark:text-[#A79BBF]">
                    {playbackLabel}
                  </span>
                  {isInspecting ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E0F2FE] dark:bg-[#0C4A6E]/50 text-[#0369A1] dark:text-[#7DD3FC] text-[10px] font-bold">
                      <Loader2 className="w-2.5 h-2.5 animate-spin" />
                      Verifying
                    </span>
                  ) : isVerifiedOk ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D1FAE5] dark:bg-[#064E3B]/55 text-[#047857] dark:text-[#6EE7B7] text-[10px] font-bold">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      Verified
                    </span>
                  ) : null}
                </div>

                <div className="font-mono text-[10px] text-[#6B607C] dark:text-[#A79BBF] truncate max-w-md">
                  {parsed.videoId
                    ? `ID: ${parsed.videoId}`
                    : parsed.streamUrl
                    ? `Stream: ${parsed.streamUrl}`
                    : parsed.embedUrl
                    ? `Embed: ${parsed.embedUrl}`
                    : parsed.normalizedUrl}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/^https?:\/\//i.test(parsed.normalizedUrl) && (
                <a
                  href={parsed.normalizedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 bg-white dark:bg-[#171324] hover:bg-[#EDE9FE] dark:hover:bg-[#2E1F5E] text-[#6B607C] dark:text-[#A79BBF] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[11px] font-bold inline-flex items-center gap-1"
                  title="Open source URL in new tab"
                >
                  <ExternalLink className="w-3 h-3" />
                  {!compact && <span>Test</span>}
                </a>
              )}

              {canPreview && (
                <button
                  type="button"
                  onClick={() => setShowPreview((p) => !p)}
                  className="px-3 py-1.5 bg-white dark:bg-[#171324] hover:bg-[#EDE9FE] dark:hover:bg-[#2E1F5E] text-[#6D28D9] dark:text-[#C4B5FD] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span>{showPreview ? 'Hide' : 'Preview'}</span>
                </button>
              )}
            </div>
          </div>

          {effectiveError && (
            <div className="flex items-start gap-2 text-[11px] font-semibold text-rose-800 dark:text-[#FDA4AF] bg-white/75 dark:bg-[#171324]/80 rounded-xl p-2.5 border border-rose-200 dark:border-rose-500/30">
              <AlertCircle className="w-4 h-4 text-[#E11D48] dark:text-[#FDA4AF] shrink-0 mt-0.5" />
              <span className="leading-relaxed">{effectiveError}</span>
            </div>
          )}

          {!effectiveError && effectiveWarning && (
            <div className="flex items-start gap-2 text-[11px] font-semibold text-amber-800 dark:text-[#FDE68A] bg-white/75 dark:bg-[#171324]/80 rounded-xl p-2.5 border border-amber-200 dark:border-amber-500/30">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-[#FCD34D] shrink-0 mt-0.5" />
              <span className="leading-relaxed">{effectiveWarning}</span>
            </div>
          )}

          {showPreview && canPreview && (
            <div className="rounded-xl overflow-hidden border border-[#E4DFEF] dark:border-[#2E2646]">
              <LessonVideoPlayer
                videoUrl={value}
                videoMetadata={videoMetadata}
                title={titleForPreview || `${parsed.providerLabel} Preview`}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
