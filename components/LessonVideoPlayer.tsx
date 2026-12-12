'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Volume1,
  Subtitles,
  Settings,
  Maximize2,
  Minimize2,
  ChevronRight,
  ChevronLeft,
  Check,
  AlertCircle,
  ExternalLink,
  Loader2,
  Download,
  CheckCircle2,
  Globe,
} from 'lucide-react';
import type { DetectedVideoMetadata } from '@/lib/types';
import { isConfiguredNextImageUrl, parseVideoSource } from '@/lib/videoUtils';
import {
  loadYouTubeIframeAPI,
  formatQualityLabel,
  YTPlayerInstance,
  YouTubeCaptionTrack,
} from '@/lib/youtubeApi';

interface LessonVideoPlayerProps {
  videoUrl?: string | null;
  videoMetadata?: DetectedVideoMetadata | null;
  title: string;
  thumbnail?: string;
  playbackSpeed?: number;
  isMuted?: boolean;
  onProgressUpdate?: (percent: number, currentSec: number, durationSec: number) => void;
  onEnded?: () => void;
  fallbackOverlay?: React.ReactNode;
}

type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'buffering' | 'ended' | 'error';
type SettingsPanel = 'none' | 'main' | 'speed' | 'quality' | 'captions';

function formatTimestamp(totalSeconds: number): string {
  if (!isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  const paddedSecs = secs < 10 ? `0${secs}` : `${secs}`;
  if (hrs > 0) {
    const paddedMins = mins < 10 ? `0${mins}` : `${mins}`;
    return `${hrs}:${paddedMins}:${paddedSecs}`;
  }
  return `${mins}:${paddedSecs}`;
}

export default function LessonVideoPlayer({
  videoUrl,
  videoMetadata,
  title,
  thumbnail = '/images/category_video_lessons.jpg',
  playbackSpeed: externalPlaybackSpeed = 1,
  isMuted: externalMuted = false,
  onProgressUpdate,
  onEnded,
  fallbackOverlay,
}: LessonVideoPlayerProps) {
  const source = useMemo(
    () => parseVideoSource(videoUrl, videoMetadata),
    [videoUrl, videoMetadata]
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const htmlVideoRef = useRef<HTMLVideoElement | null>(null);
  const embedIframeRef = useRef<HTMLIFrameElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const hideControlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playRevealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Callbacks stored in refs so YT event listeners never go stale
  const onProgressRef = useRef(onProgressUpdate);
  const onEndedRef = useRef(onEnded);
  useEffect(() => {
    onProgressRef.current = onProgressUpdate;
    onEndedRef.current = onEnded;
  }, [onProgressUpdate, onEnded]);

  // Core playback state
  const [status, setStatus] = useState<PlayerStatus>(() =>
    source.playbackMethod === 'youtube_api' ? 'loading' : 'idle'
  );
  const [errorReason, setErrorReason] = useState<string | null>(null);
  const [embedStarted, setEmbedStarted] = useState(false);
  const [embedMarkedWatched, setEmbedMarkedWatched] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedFraction, setBufferedFraction] = useState(0);
  const [volume, setVolume] = useState(100);
  const [muted, setMuted] = useState(externalMuted);
  const [playbackRate, setPlaybackRate] = useState(externalPlaybackSpeed);
  const [availableRates, setAvailableRates] = useState<number[]>([0.5, 0.75, 1, 1.25, 1.5, 2]);

  // Quality & Captions state
  const [availableQualities, setAvailableQualities] = useState<string[]>([]);
  const [selectedQuality, setSelectedQuality] = useState<string>('auto');
  const [activeQuality, setActiveQuality] = useState<string>('auto');
  const [captionsEnabled, setCaptionsEnabled] = useState<boolean>(true);
  const [captionTracks, setCaptionTracks] = useState<YouTubeCaptionTrack[]>([]);
  const [selectedTrackCode, setSelectedTrackCode] = useState<string>('en');

  // Interactive UI state
  const [controlsVisible, setControlsVisible] = useState(true);
  const [videoFrameVisible, setVideoFrameVisible] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [settingsPanel, setSettingsPanel] = useState<SettingsPanel>('none');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTheaterFallback, setIsTheaterFallback] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubHoverTime, setScrubHoverTime] = useState<number | null>(null);
  const [scrubHoverPct, setScrubHoverPct] = useState<number>(0);
  const [seekFeedback, setSeekFeedback] = useState<'back' | 'forward' | null>(null);

  const isScrubbingRef = useRef(isScrubbing);
  const mutedRef = useRef(muted);
  const volumeRef = useRef(volume);
  const playbackRateRef = useRef(playbackRate);
  const captionsEnabledRef = useRef(captionsEnabled);
  const durationRef = useRef(duration);

  useEffect(() => {
    isScrubbingRef.current = isScrubbing;
    mutedRef.current = muted;
    volumeRef.current = volume;
    playbackRateRef.current = playbackRate;
    captionsEnabledRef.current = captionsEnabled;
    durationRef.current = duration;
  }, [isScrubbing, muted, volume, playbackRate, captionsEnabled, duration]);

  // Sync external prop changes
  const [prevVideoKey, setPrevVideoKey] = useState(videoUrl);
  if (videoUrl !== prevVideoKey) {
    setPrevVideoKey(videoUrl);
    setStatus(source.playbackMethod === 'youtube_api' ? 'loading' : 'idle');
    setErrorReason(null);
    setEmbedStarted(false);
    setEmbedMarkedWatched(false);
    setCurrentTime(0);
    setDuration(0);
    setBufferedFraction(0);
    setAvailableQualities([]);
    setSelectedQuality('auto');
    setActiveQuality('auto');
    setCaptionTracks([]);
    setSettingsPanel('none');
    setControlsVisible(true);
    setVideoFrameVisible(false);
    setThumbFailed(false);
  }

  const [prevExtSpeed, setPrevExtSpeed] = useState(externalPlaybackSpeed);
  if (externalPlaybackSpeed !== prevExtSpeed) {
    setPrevExtSpeed(externalPlaybackSpeed);
    setPlaybackRate(externalPlaybackSpeed);
  }

  const [prevExtMuted, setPrevExtMuted] = useState(externalMuted);
  if (externalMuted !== prevExtMuted) {
    setPrevExtMuted(externalMuted);
    setMuted(externalMuted);
  }

  // Schedule auto-hiding controls while actively playing
  const pokeControls = useCallback(() => {
    setControlsVisible(true);
    if (hideControlsTimerRef.current) {
      clearTimeout(hideControlsTimerRef.current);
    }
    if (status === 'playing' && settingsPanel === 'none' && !isScrubbing) {
      hideControlsTimerRef.current = setTimeout(() => {
        setControlsVisible(false);
      }, 3600);
    }
  }, [status, settingsPanel, isScrubbing]);

  useEffect(() => {
    if (status !== 'playing' || settingsPanel !== 'none' || isScrubbing) {
      if (hideControlsTimerRef.current) {
        clearTimeout(hideControlsTimerRef.current);
      }
      return;
    }
    hideControlsTimerRef.current = setTimeout(() => {
      setControlsVisible(false);
    }, 3600);
    return () => {
      if (hideControlsTimerRef.current) clearTimeout(hideControlsTimerRef.current);
    };
  }, [status, settingsPanel, isScrubbing]);

  // Helper to inspect YouTube caption tracks & quality levels safely
  const syncYouTubeMetadata = useCallback((player: YTPlayerInstance, applyInitialCaptions: boolean) => {
    try {
      const rates = player.getAvailablePlaybackRates?.();
      if (Array.isArray(rates) && rates.length > 0) {
        setAvailableRates(rates);
      }
    } catch {
      // ignore
    }

    try {
      const levels = player.getAvailableQualityLevels?.();
      if (Array.isArray(levels) && levels.length > 0) {
        setAvailableQualities(levels);
      }
      const q = player.getPlaybackQuality?.();
      if (q) setActiveQuality(String(q));
    } catch {
      // ignore
    }

    try {
      const modules = player.getOptions?.() || [];
      const ccMod = modules.includes('cc') ? 'cc' : 'captions';
      if (applyInitialCaptions) {
        player.loadModule?.(ccMod);
      }
      const tracks = player.getOption?.(ccMod, 'tracklist') as YouTubeCaptionTrack[] | undefined;
      if (Array.isArray(tracks) && tracks.length > 0) {
        setCaptionTracks(tracks);
        if (applyInitialCaptions) {
          const preferred =
            tracks.find((t) => t.languageCode?.toLowerCase().startsWith('en')) || tracks[0];
          if (preferred) {
            setSelectedTrackCode(preferred.languageCode);
            player.setOption?.(ccMod, 'track', preferred);
          }
        }
      }
    } catch {
      // Captions module may not be ready until playback begins
    }
  }, []);

  // Mount & manage Chromeless YouTube IFrame Player API
  useEffect(() => {
    if (source.type !== 'youtube' || !source.videoId) {
      return;
    }

    let isCancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    const videoId = source.videoId;
    const startSec = source.startSeconds || 0;

    loadYouTubeIframeAPI()
      .then((YT) => {
        if (isCancelled || !ytMountRef.current) return;

        // Clear mount target before mounting a fresh player
        ytMountRef.current.innerHTML = '';
        const hostEl = document.createElement('div');
        hostEl.className = 'w-full h-full';
        ytMountRef.current.appendChild(hostEl);

        const player = new YT.Player(hostEl, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            controls: 0,
            modestbranding: 1,
            rel: 0,
            iv_load_policy: 3,
            fs: 0,
            disablekb: 1,
            playsinline: 1,
            enablejsapi: 1,
            cc_load_policy: 1,
            cc_lang_pref: 'en',
            hl: 'en',
            start: startSec > 0 ? startSec : undefined,
            origin: typeof window !== 'undefined' ? window.location.origin : undefined,
          },
          events: {
            onReady: (event) => {
              if (isCancelled) return;
              const p = event.target;
              ytPlayerRef.current = p;

              try {
                const iframe = p.getIframe?.();
                if (iframe) {
                  iframe.tabIndex = -1;
                  iframe.setAttribute('aria-hidden', 'true');
                }
              } catch {
                // ignore
              }

              const dur = p.getDuration?.() || 0;
              if (dur > 0) setDuration(dur);
              if (startSec > 0) setCurrentTime(startSec);

              try {
                if (mutedRef.current) p.mute();
                else p.unMute();
                p.setVolume(volumeRef.current);
                p.setPlaybackRate(playbackRateRef.current);
              } catch {
                // ignore
              }

              syncYouTubeMetadata(p, captionsEnabledRef.current);
              setVideoFrameVisible(false);
              setStatus('idle');
            },
            onApiChange: (event) => {
              if (isCancelled) return;
              syncYouTubeMetadata(event.target, captionsEnabledRef.current);
            },
            onPlaybackQualityChange: (event) => {
              if (isCancelled) return;
              setActiveQuality(String(event.data || 'auto'));
            },
            onPlaybackRateChange: (event) => {
              if (isCancelled) return;
              if (typeof event.data === 'number') {
                setPlaybackRate(event.data);
              }
            },
            onStateChange: (event) => {
              if (isCancelled) return;
              const p = event.target;
              const st = event.data;

              if (playRevealTimerRef.current) {
                clearTimeout(playRevealTimerRef.current);
                playRevealTimerRef.current = null;
              }

              if (st === YT.PlayerState.PLAYING) {
                setStatus('playing');
                const dur = p.getDuration?.() || 0;
                if (dur > 0) setDuration(dur);
                syncYouTubeMetadata(p, false);
                playRevealTimerRef.current = setTimeout(() => {
                  if (!isCancelled) {
                    setVideoFrameVisible(true);
                  }
                }, 350);
              } else if (st === YT.PlayerState.PAUSED) {
                setVideoFrameVisible(false);
                setStatus('paused');
              } else if (st === YT.PlayerState.BUFFERING) {
                setVideoFrameVisible(false);
                setStatus('buffering');
              } else if (st === YT.PlayerState.ENDED) {
                setVideoFrameVisible(false);
                setStatus('ended');
                const dur = p.getDuration?.() || durationRef.current;
                setCurrentTime(dur);
                if (onEndedRef.current) onEndedRef.current();
              } else if (st === YT.PlayerState.CUED) {
                setVideoFrameVisible(false);
                setStatus('idle');
              }
            },
            onError: (event) => {
              if (isCancelled) return;
              if (playRevealTimerRef.current) {
                clearTimeout(playRevealTimerRef.current);
                playRevealTimerRef.current = null;
              }
              setVideoFrameVisible(false);
              const code = event.data;
              if (code === 101 || code === 150) {
                setErrorReason('The video owner disabled playback inside embedded players.');
              } else if (code === 100) {
                setErrorReason('This video could not be found or was set to private.');
              } else {
                setErrorReason('This video could not be loaded inside the player.');
              }
              setStatus('error');
            },
          },
        });

        ytPlayerRef.current = player;

        // Smooth 250ms timeline polling
        pollTimer = setInterval(() => {
          const p = ytPlayerRef.current;
          if (!p || isScrubbingRef.current) return;
          try {
            const pState = p.getPlayerState?.();
            if (pState === YT.PlayerState.PLAYING || pState === YT.PlayerState.BUFFERING) {
              const cur = p.getCurrentTime?.() || 0;
              const dur = p.getDuration?.() || 0;
              const loaded = p.getVideoLoadedFraction?.() || 0;
              setCurrentTime(cur);
              if (dur > 0) {
                setDuration(dur);
                const pct = Math.min(100, Math.round((cur / dur) * 100));
                if (onProgressRef.current) {
                  onProgressRef.current(pct, cur, dur);
                }
              }
              setBufferedFraction(loaded);
            }
          } catch {
            // ignore transient polling errors
          }
        }, 250);
      })
      .catch(() => {
        if (!isCancelled) {
          setErrorReason('Unable to initialize the video player script.');
          setStatus('error');
        }
      });

    return () => {
      isCancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      if (playRevealTimerRef.current) {
        clearTimeout(playRevealTimerRef.current);
        playRevealTimerRef.current = null;
      }
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
    };
  }, [source.type, source.videoId, source.startSeconds, syncYouTubeMetadata]);

  // Sync volume, mute, playbackRate into active engine (YT or HTML5)
  useEffect(() => {
    if (source.type === 'youtube' && ytPlayerRef.current) {
      try {
        if (muted) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
        ytPlayerRef.current.setVolume(volume);
      } catch {
        // ignore
      }
    }
    if (source.type === 'direct' && htmlVideoRef.current) {
      htmlVideoRef.current.muted = muted;
      htmlVideoRef.current.volume = Math.max(0, Math.min(1, volume / 100));
    }
  }, [muted, volume, source.type]);

  useEffect(() => {
    if (source.type === 'youtube' && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.setPlaybackRate(playbackRate);
      } catch {
        // ignore
      }
    }
    if (source.type === 'direct' && htmlVideoRef.current) {
      htmlVideoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, source.type]);

  // Vimeo postMessage progress & end-of-video listener
  useEffect(() => {
    if (source.playbackMethod !== 'embed_iframe' || source.provider !== 'vimeo' || !embedStarted) {
      return;
    }

    const handleMessage = (event: MessageEvent) => {
      if (!event.origin.includes('vimeo.com')) return;
      let payload: Record<string, unknown> | null = null;
      if (typeof event.data === 'string') {
        try {
          payload = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }
      } else if (event.data && typeof event.data === 'object') {
        payload = event.data as Record<string, unknown>;
      }
      if (!payload) return;

      const eventName = payload.event;
      const eventData = (payload.data || {}) as {
        seconds?: number;
        percent?: number;
        duration?: number;
        message?: string;
      };

      if (eventName === 'ready' && embedIframeRef.current?.contentWindow) {
        const subscribe = (val: string) =>
          embedIframeRef.current?.contentWindow?.postMessage(
            JSON.stringify({ method: 'addEventListener', value: val }),
            '*'
          );
        subscribe('play');
        subscribe('timeupdate');
        subscribe('finish');
        subscribe('error');
      } else if (eventName === 'timeupdate' && typeof eventData.percent === 'number') {
        const pct = Math.min(100, Math.round(eventData.percent * 100));
        onProgressRef.current?.(pct, eventData.seconds || 0, eventData.duration || 0);
      } else if (eventName === 'finish') {
        setEmbedMarkedWatched(true);
        onEndedRef.current?.();
      } else if (eventName === 'error') {
        setErrorReason(
          eventData.message || 'This Vimeo video is private or restricted from embedding.'
        );
        setStatus('error');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [source.playbackMethod, source.provider, embedStarted]);

  // Listen to native fullscreen changes
  useEffect(() => {
    const handleFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const fsEl = document.fullscreenElement || doc.webkitFullscreenElement || null;
      setIsFullscreen(Boolean(fsEl && containerRef.current && fsEl === containerRef.current));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  // Unified Player Actions
  const togglePlayPause = useCallback(() => {
    pokeControls();
    setSettingsPanel('none');

    if (source.type === 'youtube') {
      const p = ytPlayerRef.current;
      if (!p) return;
      if (status === 'playing' || status === 'buffering') {
        if (playRevealTimerRef.current) {
          clearTimeout(playRevealTimerRef.current);
          playRevealTimerRef.current = null;
        }
        setVideoFrameVisible(false);
        setStatus('paused');
        p.pauseVideo();
      } else {
        if (status === 'ended') {
          p.seekTo(0, true);
        }
        setStatus('buffering');
        p.playVideo();
      }
      return;
    }

    if (source.type === 'direct' && htmlVideoRef.current) {
      const vid = htmlVideoRef.current;
      if (vid.paused || vid.ended) {
        if (vid.ended) vid.currentTime = 0;
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    }
  }, [source.type, status, pokeControls]);

  const seekToSeconds = useCallback(
    (targetSec: number) => {
      const clamped = Math.max(0, Math.min(duration || 0, targetSec));
      setCurrentTime(clamped);

      if (source.type === 'youtube' && ytPlayerRef.current) {
        ytPlayerRef.current.seekTo(clamped, true);
      } else if (source.type === 'direct' && htmlVideoRef.current) {
        htmlVideoRef.current.currentTime = clamped;
      }
    },
    [duration, source.type]
  );

  const skipBy = useCallback(
    (delta: number) => {
      pokeControls();
      seekToSeconds(currentTime + delta);
      setSeekFeedback(delta < 0 ? 'back' : 'forward');
      window.setTimeout(() => setSeekFeedback(null), 500);
    },
    [currentTime, pokeControls, seekToSeconds]
  );

  const toggleMute = useCallback(() => {
    pokeControls();
    if (muted && volume === 0) {
      setVolume(75);
    }
    setMuted((m) => !m);
  }, [muted, volume, pokeControls]);

  const applyCaptionsState = useCallback(
    (enable: boolean, langCode?: string) => {
      setCaptionsEnabled(enable);
      if (langCode) setSelectedTrackCode(langCode);

      if (source.type === 'youtube' && ytPlayerRef.current) {
        const p = ytPlayerRef.current;
        try {
          const modules = p.getOptions?.() || [];
          const ccMod = modules.includes('cc') ? 'cc' : 'captions';
          if (enable) {
            p.loadModule?.(ccMod);
            const targetCode = langCode || selectedTrackCode;
            const matched =
              captionTracks.find((t) => t.languageCode === targetCode) ||
              captionTracks.find((t) => t.languageCode?.toLowerCase().startsWith('en')) ||
              captionTracks[0];
            p.setOption?.(
              ccMod,
              'track',
              matched || { languageCode: targetCode || 'en' }
            );
          } else {
            p.setOption?.(ccMod, 'track', {});
            p.unloadModule?.(ccMod);
          }
        } catch {
          // ignore
        }
      }

      if (source.type === 'direct' && htmlVideoRef.current) {
        const tracks = htmlVideoRef.current.textTracks;
        for (let i = 0; i < tracks.length; i += 1) {
          if (!enable) {
            tracks[i].mode = 'hidden';
          } else {
            tracks[i].mode =
              !langCode || tracks[i].language === langCode || i === 0 ? 'showing' : 'hidden';
          }
        }
      }
    },
    [source.type, selectedTrackCode, captionTracks]
  );

  const handleSelectQuality = useCallback(
    (q: string) => {
      setSelectedQuality(q);
      if (source.type === 'youtube' && ytPlayerRef.current) {
        try {
          ytPlayerRef.current.setPlaybackQuality(q);
          const cur = ytPlayerRef.current.getCurrentTime?.() || 0;
          // Nudge quality refresh cleanly if playing
          if (q !== 'auto') {
            ytPlayerRef.current.seekTo?.(cur, true);
          }
        } catch {
          // ignore
        }
      }
      setSettingsPanel('main');
    },
    [source.type]
  );

  const toggleFullscreen = useCallback(async () => {
    pokeControls();
    const el = containerRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> })
      | null;
    if (!el) return;

    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void>;
    };

    try {
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
        setIsTheaterFallback(false);
        return;
      }

      if (isTheaterFallback) {
        setIsTheaterFallback(false);
        return;
      }

      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      } else {
        setIsTheaterFallback(true);
      }
    } catch {
      // Fallback for iOS Safari / restricted sandbox iframes
      setIsTheaterFallback((prev) => !prev);
    }
  }, [isTheaterFallback, pokeControls]);

  // Scrubber pointer interactions
  const computeTimeFromPointer = (clientX: number) => {
    if (!scrubberRef.current || !duration) return { sec: 0, pct: 0 };
    const rect = scrubberRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return { sec: ratio * duration, pct: ratio * 100 };
  };

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    const { sec, pct } = computeTimeFromPointer(e.clientX);
    setScrubHoverTime(sec);
    setScrubHoverPct(pct);
    setCurrentTime(sec);
  };

  const handleScrubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const { sec, pct } = computeTimeFromPointer(e.clientX);
    setScrubHoverTime(sec);
    setScrubHoverPct(pct);
    if (isScrubbing) {
      setCurrentTime(sec);
    }
  };

  const handleScrubPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    const { sec } = computeTimeFromPointer(e.clientX);
    setIsScrubbing(false);
    seekToSeconds(sec);
  };

  // Keyboard shortcuts when player is focused
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (source.type === 'none') return;
    if (e.key === ' ' || e.key.toLowerCase() === 'k') {
      e.preventDefault();
      togglePlayPause();
    } else if (e.key.toLowerCase() === 'm') {
      e.preventDefault();
      toggleMute();
    } else if (e.key.toLowerCase() === 'c') {
      e.preventDefault();
      applyCaptionsState(!captionsEnabled);
    } else if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      void toggleFullscreen();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      skipBy(-5);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      skipBy(5);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setMuted(false);
      setVolume((v) => Math.min(100, v + 10));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setVolume((v) => Math.max(0, v - 10));
    } else if (e.key === 'Escape' && isTheaterFallback) {
      setIsTheaterFallback(false);
    }
  };

  // If no video URL is attached, render the caller's interactive fallback overlay
  if (source.playbackMethod === 'none') {
    return <>{fallbackOverlay}</>;
  }

  const candidatePoster = thumbFailed ? thumbnail : source.thumbnailUrl || thumbnail;
  const resolvedPosterSrc = isConfiguredNextImageUrl(candidatePoster)
    ? candidatePoster
    : isConfiguredNextImageUrl(thumbnail)
    ? thumbnail
    : '/images/category_video_lessons.jpg';

  // Invalid / Private / Webpage / Unsupported URL Card
  if (source.playbackMethod === 'invalid') {
    const safeExternalHref = /^https?:\/\//i.test(source.originalUrl) ? source.originalUrl : '';
    return (
      <div className="relative aspect-video w-full bg-[#1E162B] flex flex-col items-center justify-center p-5 text-center text-white">
        <div className="max-w-md space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-400/35 flex items-center justify-center mx-auto">
            <AlertCircle className="w-5 h-5 text-rose-300" />
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-300">
              {source.providerLabel || 'Unsupported Video Source'}
            </div>
            <div className="font-display font-bold text-sm sm:text-base">{title}</div>
          </div>
          <p className="text-xs text-white/80 leading-relaxed">
            {source.errorMessage ||
              'This video link is invalid, private, or cannot be played inside the lesson player.'}
          </p>
          {safeExternalHref && (
            <a
              href={safeExternalHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/15 hover:bg-white/25 text-white text-xs font-bold rounded-xl transition-colors"
            >
              <span>Open Link Externally</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    );
  }

  // Download-only Resource Card (non-streamable formats / archives / documents / OneDrive share)
  if (source.playbackMethod === 'download_only') {
    return (
      <div className="relative aspect-video w-full bg-[#1E162B] flex flex-col items-center justify-center p-5 text-center text-white overflow-hidden">
        <Image
          src={resolvedPosterSrc}
          alt={title}
          fill
          referrerPolicy="no-referrer"
          onError={() => setThumbFailed(true)}
          className="object-cover opacity-20"
        />
        <div className="relative z-10 max-w-md space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#6D28D9]/35 border border-purple-300/35 flex items-center justify-center mx-auto">
            <Download className="w-5 h-5 text-purple-200" />
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-purple-300">
              {source.providerLabel} · Downloadable Resource
            </div>
            <div className="font-display font-bold text-sm sm:text-base">{title}</div>
          </div>
          <p className="text-xs text-white/80 leading-relaxed">
            {source.warningMessage ||
              source.errorMessage ||
              'This video resource is formatted for download rather than inline browser streaming.'}
          </p>
          <a
            href={source.normalizedUrl || source.originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-xl border-b-4 border-[#4C1D95] transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download / Open Video</span>
          </a>
        </div>
      </div>
    );
  }

  // Multi-Provider Embedded IFrame Player (Vimeo, Google Drive, Loom, Dailymotion, Wistia, Streamable, Custom Embeds)
  if (source.playbackMethod === 'embed_iframe' && source.embedUrl) {
    let activeEmbedSrc = source.embedUrl;
    if (embedStarted) {
      try {
        const u = new URL(source.embedUrl);
        if (['vimeo', 'loom', 'dailymotion', 'streamable', 'wistia'].includes(source.provider)) {
          u.searchParams.set('autoplay', '1');
        }
        activeEmbedSrc = u.toString();
      } catch {
        activeEmbedSrc = source.embedUrl;
      }
    }

    if (status === 'error') {
      return (
        <div className="relative aspect-video w-full bg-[#1E162B] flex flex-col items-center justify-center p-5 text-center text-white">
          <div className="max-w-sm space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center mx-auto">
              <AlertCircle className="w-5 h-5 text-amber-300" />
            </div>
            <div className="font-display font-bold text-sm">{title}</div>
            <p className="text-xs text-white/80 leading-relaxed">
              {errorReason ||
                `${source.providerLabel} prevented embedded playback (it may be private or embed-restricted).`}
            </p>
            <a
              href={source.normalizedUrl || source.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-xl border-b-4 border-[#4C1D95] transition-all"
            >
              <span>Open in {source.providerLabel}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col bg-[#120D1B]">
        <div className="relative aspect-video w-full overflow-hidden bg-black">
          {!embedStarted ? (
            <div
              onClick={() => setEmbedStarted(true)}
              className="absolute inset-0 z-20 flex flex-col items-center justify-center cursor-pointer bg-[#120D1B]"
            >
              <Image
                src={resolvedPosterSrc}
                alt={title}
                fill
                referrerPolicy="no-referrer"
                onError={() => setThumbFailed(true)}
                className="object-cover opacity-50"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#120D1B] via-[#120D1B]/55 to-[#120D1B]/70" />

              <div className="relative z-10 flex flex-col items-center gap-3 px-4 text-center">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-[10px] font-extrabold uppercase tracking-wider text-purple-200 backdrop-blur-xs">
                  <Globe className="w-3 h-3" />
                  <span>{source.providerLabel}</span>
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEmbedStarted(true);
                  }}
                  className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-[#6D28D9] hover:bg-[#5B21B6] text-white flex items-center justify-center border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[3px] shadow-2xl transition-all cursor-pointer"
                  aria-label={`Play ${source.providerLabel} video`}
                >
                  <Play className="w-7 h-7 fill-white ml-0.5" />
                </button>
                <div className="font-display font-bold text-xs sm:text-sm text-white line-clamp-1 max-w-md">
                  {title}
                </div>
              </div>
            </div>
          ) : (
            <iframe
              ref={embedIframeRef}
              key={activeEmbedSrc}
              src={activeEmbedSrc}
              title={title}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media; accelerometer; gyroscope"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="w-full h-full border-0"
              onError={() => {
                setErrorReason(`Could not load embedded player from ${source.providerLabel}.`);
                setStatus('error');
              }}
            />
          )}
        </div>

        {/* Clean helper footer for iframe embeds */}
        <div className="px-3.5 py-2 bg-[#1A1328] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/80">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-white/10 text-purple-200 font-bold text-[10px]">
              {source.providerLabel}
            </span>
            <a
              href={source.normalizedUrl || source.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-white/75 hover:text-white underline-offset-2 hover:underline truncate"
            >
              <span>Open externally</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>

          {onEnded && source.provider !== 'vimeo' && (
            <button
              type="button"
              onClick={() => {
                setEmbedMarkedWatched(true);
                onProgressRef.current?.(100, 1, 1);
                onEndedRef.current?.();
              }}
              className={`px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                embedMarkedWatched
                  ? 'bg-emerald-500/25 text-emerald-300'
                  : 'bg-[#6D28D9] hover:bg-[#5B21B6] text-white'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{embedMarkedWatched ? 'Watched' : 'Mark Lesson Watched'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const effectiveControlsVisible =
    controlsVisible || status !== 'playing' || settingsPanel !== 'none' || isScrubbing;

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = Math.min(100, Math.max(progressPct, bufferedFraction * 100));
  const isYouTubeConcealed = source.type === 'youtube' && !videoFrameVisible;
  const showOverlayPoster =
    status === 'idle' ||
    status === 'loading' ||
    status === 'paused' ||
    status === 'ended' ||
    isYouTubeConcealed;
  const qualityOptions =
    availableQualities.length > 0
      ? availableQualities
      : ['auto', 'hd1080', 'hd720', 'large', 'medium', 'small'];

  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;
  const directPlaybackUrl = source.streamUrl || source.normalizedUrl || source.originalUrl;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseMove={pokeControls}
      onMouseLeave={() => {
        if (status === 'playing' && settingsPanel === 'none' && !isScrubbing) {
          setControlsVisible(false);
        }
      }}
      className={`group relative overflow-hidden bg-[#120D1B] select-none focus:outline-none ${
        isTheaterFallback
          ? 'fixed inset-0 z-[90] w-screen h-screen flex items-center justify-center'
          : isFullscreen
          ? 'w-full h-full flex items-center justify-center'
          : 'aspect-video w-full'
      }`}
    >
      {/* 1. Video Engine Layer (Chromeless YouTube IFrame OR Direct HTML5 Video / Dropbox Stream) */}
      <div className="relative w-full h-full aspect-video max-h-full">
        {source.type === 'youtube' && (
          <div
            ref={ytMountRef}
            aria-hidden={!videoFrameVisible}
            className={`w-full h-full pointer-events-none select-none transition-opacity duration-300 [&>iframe]:w-full [&>iframe]:h-full [&>iframe]:border-0 ${
              videoFrameVisible ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {source.type === 'direct' && directPlaybackUrl && (
          <video
            ref={htmlVideoRef}
            key={directPlaybackUrl}
            src={directPlaybackUrl}
            poster={resolvedPosterSrc}
            playsInline
            preload="metadata"
            muted={muted}
            onLoadedMetadata={(e) => {
              const vid = e.currentTarget;
              if (vid.duration && isFinite(vid.duration)) {
                setDuration(vid.duration);
              }
              vid.playbackRate = playbackRate;
              vid.volume = Math.max(0, Math.min(1, volume / 100));
            }}
            onPlay={() => setStatus('playing')}
            onPause={() => {
              if (!htmlVideoRef.current?.ended) setStatus('paused');
            }}
            onWaiting={() => setStatus('buffering')}
            onPlaying={() => setStatus('playing')}
            onProgress={(e) => {
              const vid = e.currentTarget;
              if (vid.duration && vid.buffered.length > 0) {
                const end = vid.buffered.end(vid.buffered.length - 1);
                setBufferedFraction(end / vid.duration);
              }
            }}
            onTimeUpdate={(e) => {
              if (isScrubbing) return;
              const vid = e.currentTarget;
              setCurrentTime(vid.currentTime);
              if (vid.duration && isFinite(vid.duration)) {
                setDuration(vid.duration);
                const pct = Math.min(100, Math.round((vid.currentTime / vid.duration) * 100));
                if (onProgressRef.current) {
                  onProgressRef.current(pct, vid.currentTime, vid.duration);
                }
              }
            }}
            onEnded={() => {
              setStatus('ended');
              if (onEndedRef.current) onEndedRef.current();
            }}
            onError={() => {
              setErrorReason(
                source.provider === 'dropbox'
                  ? 'This Dropbox video stream could not be loaded. Confirm the shared file exists, is public, and uses MP4/WebM format.'
                  : 'This video stream could not be loaded directly in the player.'
              );
              setStatus('error');
            }}
            className="w-full h-full object-contain bg-black pointer-events-none"
          />
        )}

        {/* 2. Transparent Click/Touch Shield (Blocks YouTube Hover/Click Chrome & Handles Custom Tap) */}
        <div
          onClick={() => {
            if (settingsPanel !== 'none') {
              setSettingsPanel('none');
              return;
            }
            togglePlayPause();
          }}
          onDoubleClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const isLeft = e.clientX - rect.left < rect.width / 2;
            skipBy(isLeft ? -10 : 10);
          }}
          className="absolute inset-0 z-10 cursor-pointer"
        />

        {/* 3. Custom Poster / Pause / Ended / Buffering / Error Overlays */}
        {status === 'error' ? (
          <div className="absolute inset-0 z-30 bg-[#1E162B] flex flex-col items-center justify-center p-5 text-center text-white">
            <Image
              src={resolvedPosterSrc}
              alt={title}
              fill
              referrerPolicy="no-referrer"
              onError={() => setThumbFailed(true)}
              className="object-cover opacity-20"
            />
            <div className="relative z-10 max-w-sm space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center mx-auto">
                <AlertCircle className="w-5 h-5 text-amber-300" />
              </div>
              <div className="font-display font-bold text-sm">{title}</div>
              <p className="text-xs text-white/80 leading-relaxed">
                {errorReason || 'This video could not be embedded.'}
              </p>
              {source.originalUrl && (
                <a
                  href={source.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-xl border-b-4 border-[#4C1D95] transition-all"
                >
                  <span>Open Video Source</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Opaque Poster, Buffering, Pause & Ended Shield — Completely blocks YouTube UI */}
            {showOverlayPoster && (
              <div
                onClick={() => {
                  if (settingsPanel !== 'none') {
                    setSettingsPanel('none');
                    return;
                  }
                  togglePlayPause();
                }}
                className="absolute inset-0 z-20 flex flex-col items-center justify-center cursor-pointer bg-[#120D1B]"
              >
                <Image
                  src={resolvedPosterSrc}
                  alt={title}
                  fill
                  referrerPolicy="no-referrer"
                  onError={() => setThumbFailed(true)}
                  className={`object-cover transition-opacity duration-200 ${
                    status === 'paused' || status === 'buffering' || (status === 'playing' && isYouTubeConcealed)
                      ? 'opacity-35'
                      : 'opacity-45'
                  }`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#120D1B] via-[#120D1B]/55 to-[#120D1B]/65" />

                <div className="relative z-10 flex items-center gap-4 sm:gap-6">
                  {status === 'paused' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        skipBy(-10);
                      }}
                      className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-xs transition-transform active:scale-95 cursor-pointer"
                      aria-label="Rewind 10 seconds"
                    >
                      <RotateCcw className="w-5 h-5" />
                    </button>
                  )}

                  {status === 'buffering' || (status === 'playing' && isYouTubeConcealed) ? (
                    <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-[#1E162B]/90 border border-white/15 text-white flex items-center justify-center shadow-2xl">
                      <Loader2 className="w-7 h-7 text-[#A78BFA] animate-spin" />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePlayPause();
                      }}
                      disabled={status === 'loading'}
                      className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-[#6D28D9] hover:bg-[#5B21B6] text-white flex items-center justify-center border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[3px] shadow-2xl transition-all cursor-pointer disabled:opacity-75"
                      aria-label={status === 'ended' ? 'Replay Video' : 'Play Video'}
                    >
                      {status === 'loading' ? (
                        <Loader2 className="w-7 h-7 animate-spin" />
                      ) : status === 'ended' ? (
                        <RotateCcw className="w-7 h-7" />
                      ) : (
                        <Play className="w-7 h-7 fill-white ml-0.5" />
                      )}
                    </button>
                  )}

                  {status === 'paused' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        skipBy(10);
                      }}
                      className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-xs transition-transform active:scale-95 cursor-pointer"
                      aria-label="Forward 10 seconds"
                    >
                      <RotateCw className="w-5 h-5" />
                    </button>
                  )}
                </div>

                {status === 'paused' && duration > 0 && (
                  <div className="relative z-10 mt-3 text-xs font-mono font-bold text-white/85 tabular-nums">
                    Paused · {formatTimestamp(currentTime)} / {formatTimestamp(duration)}
                  </div>
                )}

                {status === 'ended' && (
                  <div className="relative z-10 mt-3 text-xs font-bold text-white/90">
                    Lesson finished · Tap to replay
                  </div>
                )}
              </div>
            )}

            {/* Buffering Spinner (Direct HTML5 Video Only — YouTube uses opaque cover above) */}
            {status === 'buffering' && !showOverlayPoster && (
              <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
                <div className="w-12 h-12 rounded-full bg-[#120D1B]/80 backdrop-blur-xs flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-[#A78BFA] animate-spin" />
                </div>
              </div>
            )}

            {/* Seek Jump Feedback Chip */}
            {seekFeedback && (
              <div
                className={`absolute top-1/2 -translate-y-1/2 z-25 pointer-events-none px-3.5 py-2 rounded-2xl bg-[#120D1B]/85 text-white text-xs font-mono font-bold flex items-center gap-1.5 backdrop-blur-xs ${
                  seekFeedback === 'back' ? 'left-6 sm:left-12' : 'right-6 sm:right-12'
                }`}
              >
                {seekFeedback === 'back' ? (
                  <>
                    <RotateCcw className="w-4 h-4 text-[#A78BFA]" />
                    <span>-10s</span>
                  </>
                ) : (
                  <>
                    <span>+10s</span>
                    <RotateCw className="w-4 h-4 text-[#A78BFA]" />
                  </>
                )}
              </div>
            )}

            {/* 4. Top Chrome Overlay (App-styled lesson title & quick status) */}
            <div
              className={`absolute top-0 inset-x-0 z-30 px-3.5 pt-2.5 pb-6 bg-gradient-to-b from-[#120D1B] via-[#120D1B]/75 to-transparent flex items-center justify-between gap-2 transition-opacity duration-200 pointer-events-none ${
                effectiveControlsVisible ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <div className="font-display font-bold text-xs sm:text-sm text-white truncate drop-shadow-xs">
                {title}
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono text-white/80 shrink-0">
                {playbackRate !== 1 && <span>{playbackRate}x</span>}
                {selectedQuality !== 'auto' && (
                  <span>{formatQualityLabel(selectedQuality)}</span>
                )}
              </div>
            </div>

            {/* 5. Settings Popover Menu (Speed, Quality, Captions, Mobile Volume) */}
            {settingsPanel !== 'none' && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-12.5 sm:bottom-14 right-2 sm:right-3 z-40 w-52 sm:w-64 max-h-[calc(100%-3.5rem)] overflow-y-auto bg-[#1E162B]/96 backdrop-blur-md border border-white/15 rounded-2xl shadow-2xl text-white text-xs"
              >
                {settingsPanel === 'main' && (
                  <div className="p-1.5 divide-y divide-white/10">
                    <button
                      type="button"
                      onClick={() => setSettingsPanel('speed')}
                      className="w-full px-3 py-2 flex items-center justify-between hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
                    >
                      <span className="font-semibold">Playback Speed</span>
                      <span className="flex items-center gap-1 text-white/75 font-mono">
                        <span>{playbackRate === 1 ? 'Normal' : `${playbackRate}x`}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSettingsPanel('quality')}
                      className="w-full px-3 py-2 flex items-center justify-between hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
                    >
                      <span className="font-semibold">Quality</span>
                      <span className="flex items-center gap-1 text-white/75 font-mono">
                        <span>
                          {selectedQuality === 'auto'
                            ? `Auto (${formatQualityLabel(activeQuality)})`
                            : formatQualityLabel(selectedQuality)}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSettingsPanel('captions')}
                      className="w-full px-3 py-2 flex items-center justify-between hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
                    >
                      <span className="font-semibold">Subtitles / CC</span>
                      <span className="flex items-center gap-1 text-white/75">
                        <span>
                          {captionsEnabled
                            ? captionTracks.find((t) => t.languageCode === selectedTrackCode)
                                ?.languageName || 'On'
                            : 'Off'}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </button>

                    <div className="px-3 py-2 space-y-1.5 sm:hidden">
                      <div className="flex items-center justify-between text-[11px] text-white/80 font-semibold">
                        <span>Volume</span>
                        <span className="font-mono tabular-nums">{muted ? 0 : volume}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={muted ? 0 : volume}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setVolume(val);
                          setMuted(val === 0);
                        }}
                        className="w-full h-1.5 bg-white/25 rounded-lg appearance-none cursor-pointer accent-[#8B5CF6]"
                      />
                    </div>
                  </div>
                )}

                {settingsPanel === 'speed' && (
                  <div className="p-1.5">
                    <button
                      type="button"
                      onClick={() => setSettingsPanel('main')}
                      className="w-full px-2.5 py-1.5 flex items-center gap-1.5 font-bold text-white/90 border-b border-white/10 mb-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Playback Speed</span>
                    </button>
                    {availableRates.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => {
                          setPlaybackRate(rate);
                          setSettingsPanel('main');
                        }}
                        className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-white/10 rounded-xl cursor-pointer font-mono"
                      >
                        <span>{rate === 1 ? '1x (Normal)' : `${rate}x`}</span>
                        {playbackRate === rate && <Check className="w-4 h-4 text-[#A78BFA]" />}
                      </button>
                    ))}
                  </div>
                )}

                {settingsPanel === 'quality' && (
                  <div className="p-1.5">
                    <button
                      type="button"
                      onClick={() => setSettingsPanel('main')}
                      className="w-full px-2.5 py-1.5 flex items-center gap-1.5 font-bold text-white/90 border-b border-white/10 mb-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Video Quality</span>
                    </button>
                    {source.type === 'direct' ? (
                      <div className="px-3 py-2 flex items-center justify-between text-white/85">
                        <span>Original Stream</span>
                        <Check className="w-4 h-4 text-[#A78BFA]" />
                      </div>
                    ) : (
                      qualityOptions.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleSelectQuality(q)}
                          className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-white/10 rounded-xl cursor-pointer"
                        >
                          <span>{formatQualityLabel(q)}</span>
                          {selectedQuality === q && <Check className="w-4 h-4 text-[#A78BFA]" />}
                        </button>
                      ))
                    )}
                  </div>
                )}

                {settingsPanel === 'captions' && (
                  <div className="p-1.5">
                    <button
                      type="button"
                      onClick={() => setSettingsPanel('main')}
                      className="w-full px-2.5 py-1.5 flex items-center gap-1.5 font-bold text-white/90 border-b border-white/10 mb-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Subtitles / Captions</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        applyCaptionsState(false);
                        setSettingsPanel('main');
                      }}
                      className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-white/10 rounded-xl cursor-pointer"
                    >
                      <span>Off</span>
                      {!captionsEnabled && <Check className="w-4 h-4 text-[#A78BFA]" />}
                    </button>
                    {captionTracks.length > 0 ? (
                      captionTracks.map((track) => (
                        <button
                          key={track.languageCode}
                          type="button"
                          onClick={() => {
                            applyCaptionsState(true, track.languageCode);
                            setSettingsPanel('main');
                          }}
                          className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-white/10 rounded-xl cursor-pointer text-left"
                        >
                          <span className="truncate">
                            {track.displayName || track.languageName || track.languageCode}
                          </span>
                          {captionsEnabled && selectedTrackCode === track.languageCode && (
                            <Check className="w-4 h-4 text-[#A78BFA] shrink-0" />
                          )}
                        </button>
                      ))
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          applyCaptionsState(true, 'en');
                          setSettingsPanel('main');
                        }}
                        className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-white/10 rounded-xl cursor-pointer"
                      >
                        <span>English (Auto)</span>
                        {captionsEnabled && <Check className="w-4 h-4 text-[#A78BFA]" />}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 6. Custom Bottom Control Bar */}
            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute bottom-0 inset-x-0 z-30 px-2.5 sm:px-3.5 pb-2 pt-8 bg-gradient-to-t from-[#120D1B]/95 via-[#120D1B]/65 to-transparent transition-opacity duration-200 ${
                effectiveControlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
              }`}
            >
              {/* Scrubber Timeline */}
              <div
                ref={scrubberRef}
                onPointerDown={handleScrubPointerDown}
                onPointerMove={handleScrubPointerMove}
                onPointerUp={handleScrubPointerUp}
                onPointerLeave={() => setScrubHoverTime(null)}
                className="relative w-full h-7 flex items-center cursor-pointer group/scrub touch-none"
                role="slider"
                aria-label="Seek video timeline"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                aria-valuenow={Math.round(currentTime)}
              >
                {scrubHoverTime !== null && duration > 0 && (
                  <div
                    className="absolute -top-6 -translate-x-1/2 px-2 py-0.5 rounded-lg bg-[#1E162B] border border-white/15 text-white font-mono text-[10px] tabular-nums pointer-events-none"
                    style={{ left: `${Math.max(6, Math.min(94, scrubHoverPct))}%` }}
                  >
                    {formatTimestamp(scrubHoverTime)}
                  </div>
                )}

                <div className="relative w-full h-1.5 group-hover/scrub:h-2 bg-white/25 rounded-full overflow-hidden transition-all">
                  <div
                    className="absolute inset-y-0 left-0 bg-white/35 rounded-full"
                    style={{ width: `${bufferedPct}%` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 bg-[#8B5CF6] rounded-full"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <div
                  className="absolute w-3.5 h-3.5 rounded-full bg-white ring-2 ring-[#6D28D9] shadow-md -translate-x-1/2 transition-transform group-hover/scrub:scale-115 pointer-events-none"
                  style={{ left: `${progressPct}%` }}
                />
              </div>

              {/* Action Controls Row */}
              <div className="flex items-center justify-between gap-1 sm:gap-2 text-white">
                {/* Left Cluster: Play/Pause, Skip, Volume, Timestamp */}
                <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
                  <button
                    type="button"
                    onClick={togglePlayPause}
                    className="w-9.5 sm:w-10 h-10 rounded-xl hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    aria-label={status === 'playing' ? 'Pause' : 'Play'}
                  >
                    {status === 'playing' ? (
                      <Pause className="w-4.5 h-4.5 fill-white" />
                    ) : (
                      <Play className="w-4.5 h-4.5 fill-white ml-0.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => skipBy(-10)}
                    className="hidden sm:flex w-9 h-10 rounded-xl hover:bg-white/15 items-center justify-center transition-colors cursor-pointer shrink-0 text-white/90"
                    title="Rewind 10s"
                    aria-label="Rewind 10 seconds"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => skipBy(10)}
                    className="hidden sm:flex w-9 h-10 rounded-xl hover:bg-white/15 items-center justify-center transition-colors cursor-pointer shrink-0 text-white/90"
                    title="Forward 10s"
                    aria-label="Forward 10 seconds"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>

                  {/* Volume Control */}
                  <div className="flex items-center group/vol">
                    <button
                      type="button"
                      onClick={toggleMute}
                      className="w-9.5 sm:w-10 h-10 rounded-xl hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      aria-label={muted ? 'Unmute' : 'Mute'}
                    >
                      <VolumeIcon className="w-4.5 h-4.5" />
                    </button>
                    <div className="hidden sm:flex items-center w-0 overflow-hidden group-hover/vol:w-20 focus-within:w-20 transition-all duration-150 pr-0 group-hover/vol:pr-2">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={muted ? 0 : volume}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setVolume(val);
                          setMuted(val === 0);
                        }}
                        aria-label="Volume"
                        className="w-full h-1.5 bg-white/30 rounded-lg appearance-none cursor-pointer accent-[#8B5CF6]"
                      />
                    </div>
                  </div>

                  {/* Time Readout */}
                  <span className="font-mono text-[11px] sm:text-xs tabular-nums text-white/90 pl-0.5 sm:pl-1 whitespace-nowrap">
                    {formatTimestamp(currentTime)} / {formatTimestamp(duration)}
                  </span>
                </div>

                {/* Right Cluster: CC, Settings (Speed/Quality/Subtitles), Fullscreen */}
                <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      pokeControls();
                      applyCaptionsState(!captionsEnabled);
                    }}
                    className={`relative w-9.5 sm:w-10 h-10 rounded-xl hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer ${
                      captionsEnabled ? 'text-white' : 'text-white/60'
                    }`}
                    title={captionsEnabled ? 'Turn off captions (C)' : 'Turn on captions (C)'}
                    aria-label="Toggle captions"
                  >
                    <Subtitles className="w-4.5 h-4.5" />
                    {captionsEnabled && (
                      <span className="absolute bottom-1.5 w-4 h-0.5 bg-[#8B5CF6] rounded-full" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      pokeControls();
                      setSettingsPanel((prev) => (prev === 'none' ? 'main' : 'none'));
                    }}
                    className={`w-9.5 sm:w-10 h-10 rounded-xl hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer ${
                      settingsPanel !== 'none' ? 'bg-white/15 text-[#A78BFA]' : 'text-white'
                    }`}
                    title="Speed, Quality & Captions"
                    aria-label="Player settings"
                  >
                    <Settings
                      className={`w-4.5 h-4.5 transition-transform duration-200 ${
                        settingsPanel !== 'none' ? 'rotate-45' : ''
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => void toggleFullscreen()}
                    className="w-9.5 sm:w-10 h-10 rounded-xl hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer"
                    title={isFullscreen || isTheaterFallback ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
                    aria-label="Toggle Fullscreen"
                  >
                    {isFullscreen || isTheaterFallback ? (
                      <Minimize2 className="w-4.5 h-4.5" />
                    ) : (
                      <Maximize2 className="w-4.5 h-4.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
