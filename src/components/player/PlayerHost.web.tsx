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

// YouTube's numeric player-state codes -> the string names the shared hook expects.
const YT_STATE_TO_NAME: Record<number, PLAYER_STATES> = {
  [-1]: 'unstarted' as PLAYER_STATES,
  0: 'ended' as PLAYER_STATES,
  1: 'playing' as PLAYER_STATES,
  2: 'paused' as PLAYER_STATES,
  3: 'buffering' as PLAYER_STATES,
  5: 'video cued' as PLAYER_STATES,
};

// --- IFrame API loader (singleton; the script may only be injected once) -----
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

export function PlayerHost() {
  const { playerRef, videoId, play, onReady, onChangeState, onError } = useYouTubePlayer();
  const volume = usePlayerStore((s) => s.volume);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const ytRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  const lastVideoIdRef = useRef<string | undefined>(undefined);

  // Always-fresh mirrors of the desired track / play intent. The YT player is
  // created asynchronously (the IFrame API must download first); by the time it
  // fires `onReady` the user may have already picked a different song. Reading
  // these refs at ready-time lets us reconcile to the LATEST track instead of
  // the one captured when the player was constructed — without this, the store
  // shows song B while the iframe keeps playing song A (the "wrong song" bug).
  const videoIdRef = useRef(videoId);
  const playRef = useRef(play);
  useEffect(() => {
    videoIdRef.current = videoId;
    playRef.current = play;
  }, [videoId, play]);

  // --- Expose the imperative API the hook polls (getCurrentTime/seekTo/…) ----
  // The native lib returns Promises for getters; we wrap YT's sync calls to match.
  // Guard every getter with `readyRef.current`: YT's Player object exists as soon
  // as `new YT.Player()` returns, but methods like `getCurrentTime()` throw until
  // the iframe fires `onReady`. Catching here keeps the polling loop silent.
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

  // --- Create the single player once we first have something to play ---------
  useEffect(() => {
    if (!videoId || ytRef.current || !hostRef.current) return;

    let cancelled = false;
    loadYouTubeAPI().then(() => {
      if (cancelled || ytRef.current || !hostRef.current || !window.YT) return;

      // Hand YT a throwaway child node to replace, so React keeps owning hostRef.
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
            // Reconcile against the latest desired track: it may have changed
            // while the IFrame API was still loading. The track-swap effect
            // bails while `readyRef` is false, so this is where a late change
            // gets applied — keeping audio in sync with the store.
            const desired = videoIdRef.current;
            const wantPlay = playRef.current;
            if (desired && desired !== lastVideoIdRef.current) {
              lastVideoIdRef.current = desired;
              if (wantPlay) event.target.loadVideoById(desired);
              else event.target.cueVideoById(desired);
            } else if (wantPlay) {
              event.target.playVideo();
            }
            onReady();
          },
          onStateChange: (event: { data: number }) => {
            const name = YT_STATE_TO_NAME[event.data];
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

  // --- Swap the track when videoId changes ----------------------------------
  useEffect(() => {
    const yt = ytRef.current;
    if (!yt || !readyRef.current || !videoId || lastVideoIdRef.current === videoId) return;
    lastVideoIdRef.current = videoId;
    if (play) yt.loadVideoById(videoId);
    else yt.cueVideoById(videoId);
  }, [videoId, play]);

  // --- Reflect play/pause ----------------------------------------------------
  useEffect(() => {
    const yt = ytRef.current;
    if (!yt || !readyRef.current) return;
    if (play) yt.playVideo();
    else yt.pauseVideo();
  }, [play]);

  // --- Reflect volume --------------------------------------------------------
  useEffect(() => {
    const yt = ytRef.current;
    if (!yt || !readyRef.current) return;
    yt.setVolume(volume);
  }, [volume]);

  // --- Tear down on unmount --------------------------------------------------
  useEffect(() => {
    return () => {
      ytRef.current?.destroy();
      ytRef.current = null;
      readyRef.current = false;
    };
  }, []);

  // Hidden host: 1×1, transparent, non-interactive — all UI lives elsewhere.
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
