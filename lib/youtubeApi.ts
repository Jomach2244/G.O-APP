'use client';

export interface YouTubeCaptionTrack {
  languageCode: string;
  languageName?: string;
  displayName?: string;
  kind?: string;
  is_default?: boolean;
}

export type YouTubeQualityLevel =
  | 'highres'
  | 'hd2160'
  | 'hd1440'
  | 'hd1080'
  | 'hd720'
  | 'large'
  | 'medium'
  | 'small'
  | 'tiny'
  | 'auto';

export interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  getDuration: () => number;
  getCurrentTime: () => number;
  getVideoLoadedFraction: () => number;
  getPlayerState: () => number;
  getPlaybackRate: () => number;
  setPlaybackRate: (suggestedRate: number) => void;
  getAvailablePlaybackRates: () => number[];
  getPlaybackQuality: () => YouTubeQualityLevel | string;
  setPlaybackQuality: (suggestedQuality: YouTubeQualityLevel | string) => void;
  getAvailableQualityLevels: () => (YouTubeQualityLevel | string)[];
  loadModule: (moduleName: string) => void;
  unloadModule: (moduleName: string) => void;
  getOptions: (moduleName?: string) => string[];
  getOption: (moduleName: string, option: string) => unknown;
  setOption: (moduleName: string, option: string, value: unknown) => void;
  getIframe?: () => HTMLIFrameElement;
  destroy: () => void;
}

export interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      host?: string;
      playerVars?: Record<string, string | number | undefined>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { target: YTPlayerInstance; data: number }) => void;
        onPlaybackQualityChange?: (event: { target: YTPlayerInstance; data: string }) => void;
        onPlaybackRateChange?: (event: { target: YTPlayerInstance; data: number }) => void;
        onApiChange?: (event: { target: YTPlayerInstance }) => void;
        onError?: (event: { target: YTPlayerInstance; data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: -1;
    ENDED: 0;
    PLAYING: 1;
    PAUSED: 2;
    BUFFERING: 3;
    CUED: 5;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

/**
 * Loads the official YouTube IFrame Player API script once per browser session
 * so we can render a chromeless player driven by our own app UI.
 */
export function loadYouTubeIframeAPI(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('YouTube IFrame API requires a browser environment.'));
  }

  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }

  if (apiPromise) {
    return apiPromise;
  }

  apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const previousReady = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {
      if (typeof previousReady === 'function') {
        try {
          previousReady();
        } catch {
          // ignore third-party callback error
        }
      }
      if (window.YT && typeof window.YT.Player === 'function') {
        resolve(window.YT);
      } else {
        apiPromise = null;
        reject(new Error('YouTube IFrame API loaded without YT.Player.'));
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src*="youtube.com/iframe_api"]'
    );

    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        apiPromise = null;
        reject(new Error('Failed to load YouTube IFrame API script.'));
      };
      document.head.appendChild(script);
    }

    // Fallback poll in case script finished loading before callback attached
    const startWait = Date.now();
    const checkInterval = window.setInterval(() => {
      if (window.YT && typeof window.YT.Player === 'function') {
        window.clearInterval(checkInterval);
        resolve(window.YT);
      } else if (Date.now() - startWait > 15000) {
        window.clearInterval(checkInterval);
        apiPromise = null;
        reject(new Error('Timed out loading YouTube IFrame API.'));
      }
    }, 150);
  });

  return apiPromise;
}

export function formatQualityLabel(level: string): string {
  switch (level) {
    case 'highres':
      return 'Original';
    case 'hd2160':
      return '2160p 4K';
    case 'hd1440':
      return '1440p HD';
    case 'hd1080':
      return '1080p HD';
    case 'hd720':
      return '720p HD';
    case 'large':
      return '480p';
    case 'medium':
      return '360p';
    case 'small':
      return '240p';
    case 'tiny':
      return '144p';
    case 'auto':
    default:
      return 'Auto';
  }
}
