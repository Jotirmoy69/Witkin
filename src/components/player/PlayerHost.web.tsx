/**
 * PlayerHost (web) — the one and only YouTube player instance for the web build.
 *
 * react-native-youtube-iframe's web entry depends on `react-native-web-webview`,
 * an unmaintained package that targets the old webpack/file-loader setup and does
 * not work with Expo's Metro web bundler. So on web we skip that library entirely
 * and drive the official YouTube IFrame Player API ourselves through a hidden
 * <iframe>.
 *
 * This mirrors the native PlayerHost exactly: it owns a single hidden player,
 * populates the same imperative ref (`YoutubeIframeRef`) that `useYouTubePlayer`
 * polls, and fires the same `onReady` / `onChangeState` / `onError` callbacks —
 * keeping the rest of the app fully platform-agnostic.
 *
 * NOTE: only `import type` may reference react-native-youtube-iframe here; a
 * runtime import would re-introduce the react-native-web-webview resolution error.
 */

import { useEffect, useRef } from 'react';
import type { PLAYER_STATES, YoutubeIframeRef } from 'react-native-youtube-iframe';

import '@/desktop/fetch';
import { DesktopPlayerHost } from '@/components/player/DesktopPlayerHost';
import { isDesktop } from '@/desktop/bridge';
import { useYouTubePlayer } from '@/hooks/useYouTubePlayer';
import { usePlayerStore } from '@/store/playerStore';

// --- Minimal typing for the slice of the YT IFrame API we use ---------------
interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  loadVideoById: (videoId: string) => void;
  cueVideoById: (videoId: string) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getVideoUrl: () => string;
  isMuted: () => boolean;
  getVolume: () => number;
  getPlaybackRate: () => number;
  getAvailablePlaybackRates: () => number[];
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: { Player: new (el: Element, options: unknown) => YTPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const YT_STATE_TO_NAME: Record<number, PLAYER_STATES> = {
  [-1]: 'unstarted' as PLAYER_STATES,
  0: 'ended' as PLAYER_STATES,
  1: 'playing' as PLAYER_STATES,
  2: 'paused' as PLAYER_STATES,
  3: 'buffering' as PLAYER_STATES,
  5: 'video cued' as PLAYER_STATES,
};

let apiPromise: Promise<void> | null = null;
function loadYouTubeAPI(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (apiPromise) return apiPromise;

  apiPromise = new Promise<void>((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve();
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  });
  return apiPromise;
}

/** The Windows app plays songs itself; only a plain browser needs YouTube's player. */
export const PlayerHost = isDesktop ? DesktopPlayerHost : YouTubePlayerHost;

function YouTubePlayerHost() {
  const { playerRef, videoId, play, loadingTrack, onReady, onChangeState, onError } = useYouTubePlayer();
  const volume = usePlayerStore((s) => s.volume);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const ytRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  const lastVideoIdRef = useRef<string | undefined>(undefined);
  /** True once loadVideoById has been called for the current loadingTrack cycle. */
  const mediaLoadStartedRef = useRef(false);

  const videoIdRef = useRef(videoId);
  const playRef = useRef(play);
  const loadingTrackRef = useRef(loadingTrack);
  useEffect(() => {
    videoIdRef.current = videoId;
    playRef.current = play;
    loadingTrackRef.current = loadingTrack;
  }, [videoId, play, loadingTrack]);

  useEffect(() => {
    mediaLoadStartedRef.current = false;
  }, [videoId]);

  useEffect(() => {
    function safeCall<T>(fn: () => T, fallback: T): Promise<T> {
      if (!readyRef.current || !ytRef.current) return Promise.resolve(fallback);
      try {
        return Promise.resolve(fn());
      } catch {
        return Promise.resolve(fallback);
      }
    }

    const ref: YoutubeIframeRef = {
      getCurrentTime: () => safeCall(() => ytRef.current!.getCurrentTime(), 0),
      getDuration: () => safeCall(() => ytRef.current!.getDuration(), 0),
      getVideoUrl: () => safeCall(() => ytRef.current!.getVideoUrl(), ''),
      isMuted: () => safeCall(() => ytRef.current!.isMuted(), false),
      getVolume: () => safeCall(() => ytRef.current!.getVolume(), 0),
      getPlaybackRate: () => safeCall(() => ytRef.current!.getPlaybackRate(), 1),
      getAvailablePlaybackRates: () => safeCall(() => ytRef.current!.getAvailablePlaybackRates(), [1]),
      seekTo: (seconds, allowSeekAhead) => ytRef.current?.seekTo(seconds, allowSeekAhead),
    };
    playerRef.current = ref;
    return () => {
      playerRef.current = null;
    };
  }, [playerRef]);

  const startMediaLoad = (yt: YTPlayer, id: string) => {
    if (mediaLoadStartedRef.current) return;
    mediaLoadStartedRef.current = true;
    yt.loadVideoById(id);
    if (playRef.current) yt.playVideo();
  };

  useEffect(() => {
    if (!videoId || ytRef.current || !hostRef.current) return;

    let cancelled = false;
    loadYouTubeAPI().then(() => {
      if (cancelled || ytRef.current || !hostRef.current || !window.YT) return;

      const mount = document.createElement('div');
      hostRef.current.appendChild(mount);
      lastVideoIdRef.current = videoId;

      ytRef.current = new window.YT.Player(mount, {
        videoId,
        playerVars: {
          controls: 0,
          rel: 0,
          fs: 0,
          disablekb: 1,
          playsinline: 1,
          modestbranding: 1,
        },
        events: {
          onReady: (event: { target: YTPlayer }) => {
            readyRef.current = true;
            event.target.setVolume(volume);

            const desired = videoIdRef.current;
            const wantPlay = playRef.current;
            const loading = loadingTrackRef.current;

            if (desired && desired !== lastVideoIdRef.current) {
              lastVideoIdRef.current = desired;
              if (loading) event.target.cueVideoById(desired);
              else if (wantPlay) event.target.loadVideoById(desired);
              else event.target.cueVideoById(desired);
            } else if (loading) {
              event.target.cueVideoById(desired ?? videoId);
            } else if (wantPlay) {
              event.target.playVideo();
            }

            onReady();
          },
          onStateChange: (event: { data: number }) => {
            const name = YT_STATE_TO_NAME[event.data];
            if (name === 'video cued' && loadingTrackRef.current && ytRef.current && videoIdRef.current) {
              startMediaLoad(ytRef.current, videoIdRef.current);
            }
            if (name) onChangeState(name);
          },
          onError: (event: { data: number }) => onError(String(event.data)),
        },
      });
    });

    return () => {
      cancelled = true;
    };
  }, [videoId, play, volume, onReady, onChangeState, onError]);

  useEffect(() => {
    const yt = ytRef.current;
    if (!yt || !readyRef.current || !videoId || lastVideoIdRef.current === videoId) return;
    lastVideoIdRef.current = videoId;
    mediaLoadStartedRef.current = false;

    if (loadingTrack) {
      yt.cueVideoById(videoId);
    } else if (play) {
      yt.loadVideoById(videoId);
    } else {
      yt.cueVideoById(videoId);
    }
  }, [videoId, play, loadingTrack]);

  useEffect(() => {
    const yt = ytRef.current;
    if (!yt || !readyRef.current || loadingTrack) return;
    if (play) yt.playVideo();
    else yt.pauseVideo();
  }, [play, loadingTrack]);

  useEffect(() => {
    const yt = ytRef.current;
    if (!yt || !readyRef.current) return;
    yt.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    return () => {
      ytRef.current?.destroy();
      ytRef.current = null;
      readyRef.current = false;
    };
  }, []);

  return <div ref={hostRef} aria-hidden style={HOST_STYLE} />;
}

const HOST_STYLE: React.CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  bottom: 0,
  left: 0,
  opacity: 0,
  pointerEvents: 'none',
};

export default PlayerHost;
