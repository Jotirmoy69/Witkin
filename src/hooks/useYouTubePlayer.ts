/**
 * useYouTubePlayer — the imperative glue between playerStore and the single
 * <YoutubePlayer> instance owned by PlayerHost.
 *
 * KEY RULE (from react-native-youtube-iframe docs):
 * The `play` prop must ALWAYS stay in sync with YouTube's internal state.
 * If we ignore a 'playing' or 'paused' event, the `play` prop desynchronises
 * and the player becomes unresponsive. So we ALWAYS sync — but we debounce
 * to avoid Android WebView flicker, and we use a short guard window after
 * user-initiated pauses so stale 'playing' events don't override user intent.
 */

import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import type { PLAYER_STATES, YoutubeIframeRef } from 'react-native-youtube-iframe';

import { useListeningStore } from '@/store/listeningStore';
import { usePlayerStore } from '@/store/playerStore';
import { toast } from '@/store/toastStore';

/** Give an unavailable video time to report its error before restoring controls. */
const START_TIMEOUT_MS = 30_000;
/** Show a patient status before assuming a slow start is a failure. */
const PREPARING_NOTICE_MS = 2_000;
/** Grace period after user pause — ignore stale 'playing' events. */
const PAUSE_GUARD_MS = 800;

export interface UseYouTubePlayer {
  playerRef: React.RefObject<YoutubeIframeRef | null>;
  videoId: string | undefined;
  play: boolean;
  loadingTrack: boolean;
  onReady: () => void;
  onChangeState: (state: PLAYER_STATES) => void;
  onError: (error: string) => void;
}

export function useYouTubePlayer(): UseYouTubePlayer {
  const playerRef = useRef<YoutubeIframeRef | null>(null);

  const currentSong = usePlayerStore((s) => s.currentSong());
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const seekToken = usePlayerStore((s) => s.seekToken);
  const seekTarget = usePlayerStore((s) => s.seekTarget);

  const setPosition = usePlayerStore((s) => s.setPosition);
  const setDuration = usePlayerStore((s) => s.setDuration);
  const setBuffering = usePlayerStore((s) => s.setBuffering);
  const setIsPlaying = usePlayerStore((s) => s.setIsPlaying);
  const handleTrackEnd = usePlayerStore((s) => s.handleTrackEnd);
  const confirmPlay = usePlayerStore((s) => s.confirmPlay);
  const pendingPlay = usePlayerStore((s) => s.pendingPlay);

  /** Fallback timer — force-confirms if 'playing' never fires. */
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Delayed status message for a normal slow start or a YouTube ad. */
  const preparingNoticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * Timestamp until which 'playing' events are ignored. Set when the user
   * explicitly pauses, so that a stale in-flight 'playing' event from
   * Android WebView doesn't immediately undo the pause.
   */
  const pauseGuardUntil = useRef(0);
  /** Track isPlaying transitions to detect user-initiated pauses. */
  const prevIsPlaying = useRef(isPlaying);

  const clearConfirmTimer = () => {
    if (confirmTimer.current) {
      clearTimeout(confirmTimer.current);
      confirmTimer.current = null;
    }
  };

  // Detect user-initiated pause: isPlaying goes true → false while not loading.
  useEffect(() => {
    if (pendingPlay) {
      // A fresh play request must not be blocked by an earlier pause event.
      pauseGuardUntil.current = 0;
    } else if (prevIsPlaying.current && !isPlaying) {
      pauseGuardUntil.current = Date.now() + PAUSE_GUARD_MS;
    }
    prevIsPlaying.current = isPlaying;
  }, [isPlaying, pendingPlay]);

  // Reset on track change.
  useEffect(() => {
    pauseGuardUntil.current = 0;
    clearConfirmTimer();
  }, [currentSong?.id]);

  // YouTube does not expose a separate ad event through this iframe. Treat a
  // delayed start as normal, tell the listener what is happening, and keep
  // waiting instead of prematurely marking the song as paused.
  useEffect(() => {
    if (!pendingPlay) {
      if (preparingNoticeTimer.current) clearTimeout(preparingNoticeTimer.current);
      preparingNoticeTimer.current = null;
      return;
    }
    preparingNoticeTimer.current = setTimeout(() => {
      if (usePlayerStore.getState().pendingPlay) {
        toast.info('Preparing music. An ad may be playing — please wait.');
      }
    }, PREPARING_NOTICE_MS);
    return () => {
      if (preparingNoticeTimer.current) clearTimeout(preparingNoticeTimer.current);
      preparingNoticeTimer.current = null;
    };
  }, [pendingPlay]);
  // Never pretend playback succeeded. If YouTube cannot start, return to the
  // paused state instead of ticking the timeline/listening total silently.
  useEffect(() => {
    if (!pendingPlay) {
      clearConfirmTimer();
      return;
    }
    clearConfirmTimer();
    confirmTimer.current = setTimeout(() => {
      confirmTimer.current = null;
      const store = usePlayerStore.getState();
      if (store.pendingPlay) {
        usePlayerStore.setState({ pendingPlay: false, isPlaying: false, isBuffering: false });
        toast.error('Could not start this song. Check your connection and try again.');
      }
    }, START_TIMEOUT_MS);
    return () => clearConfirmTimer();
  }, [pendingPlay]);

  // --- Position polling (1 s cadence) while playing -----------------------
  useEffect(() => {
    if (!isPlaying || !currentSong) return;

    const interval = setInterval(() => {
      useListeningStore.getState().addSeconds(1);
      const ref = playerRef.current;
      if (!ref) return;
      ref
        .getCurrentTime()
        .then((seconds) => setPosition(seconds))
        .catch(() => {});
    }, 1000);

    return () => clearInterval(interval);
  }, [isPlaying, currentSong, setPosition]);

  // --- Seek handling ------------------------------------------------------
  const lastSeekToken = useRef(seekToken);
  useEffect(() => {
    if (seekToken === lastSeekToken.current) return;
    lastSeekToken.current = seekToken;
    playerRef.current?.seekTo(seekTarget, true);
  }, [seekToken, seekTarget]);

  // --- Event handlers -----------------------------------------------------

  const onReady = useCallback(() => {
    const store = usePlayerStore.getState();
    if (!store.pendingPlay && store.isBuffering) {
      setBuffering(false);
    }
    const ref = playerRef.current;
    if (ref) {
      ref.getDuration().then((seconds) => {
        if (seconds > 0) setDuration(seconds);
      }).catch(() => {});
    }
  }, [setBuffering, setDuration]);

  const onChangeState = useCallback(
    (state: PLAYER_STATES) => {
      switch (state) {
        /* ---- BUFFERING ------------------------------------------------- */
        case 'buffering':
        case 'video cued': {
          const s = usePlayerStore.getState();
          if (!s.isBuffering) setBuffering(true);
          break;
        }

        /* ---- PLAYING --------------------------------------------------- */
        case 'playing': {
          clearConfirmTimer();

          // Guard: if the user JUST paused, ignore this stale event so
          // it doesn't undo the pause. The guard expires after PAUSE_GUARD_MS
          // so normal playback resumes cleanly.
          if (Date.now() < pauseGuardUntil.current) break;

          const s = usePlayerStore.getState();

          // Grab duration on first play of this track.
          if (s.pendingPlay) {
            const ref = playerRef.current;
            ref?.getDuration().then((seconds) => {
              if (seconds > 0) setDuration(seconds);
            }).catch(() => {});
          }

          if (s.isBuffering) setBuffering(false);

          // Always sync isPlaying=true (per library docs: play prop must
          // stay in sync with the player's internal state).
          if (s.pendingPlay) {
            toast.dismiss();
            confirmPlay(); // sets isPlaying=true, pendingPlay=false
          } else if (!s.isPlaying) {
            setIsPlaying(true);
          }
          break;
        }

        /* ---- PAUSED ---------------------------------------------------- */
        case 'paused':
          // Intentionally ignored.
          //
          // User pause: togglePlay() already set isPlaying=false BEFORE
          // YouTube fires this event, so syncing here is redundant.
          //
          // Android transient pause (chunk load): YouTube fires 'paused'
          // briefly while isPlaying=true. If we synced, it would desync
          // the play prop and cause a flicker loop. Ignoring is safe.
          break;

        /* ---- ENDED ----------------------------------------------------- */
        case 'ended': {
          const s = usePlayerStore.getState();
          if (s.pendingPlay) break; // Pre-roll ad finished.
          clearConfirmTimer();
          if (s.isBuffering) setBuffering(false);
          handleTrackEnd();
          break;
        }

        default:
          break;
      }
    },
    [setBuffering, setDuration, setIsPlaying, handleTrackEnd, confirmPlay],
  );

  const onError = useCallback(
    (error: string) => {
      clearConfirmTimer();
      const s = usePlayerStore.getState();
      if (s.isBuffering) setBuffering(false);
      toast.error(`This song could not be played (${error}).`);
      handleTrackEnd();
    },
    [setBuffering, handleTrackEnd],
  );

  // --- Background resume --------------------------------------------------
  const resumeBackgroundPlayback = useCallback(() => {
    const { isPlaying: playing, currentIndex } = usePlayerStore.getState();
    if (!playing || currentIndex < 0) return;
    setIsPlaying(true);
  }, [setIsPlaying]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let prevState = AppState.currentState;
    const subscription = AppState.addEventListener('change', (nextState) => {
      const wasBackgrounded = prevState === 'background' || prevState === 'inactive';
      prevState = nextState;
      if (nextState === 'active' && wasBackgrounded) {
        resumeBackgroundPlayback();
      }
    });
    return () => subscription.remove();
  }, [resumeBackgroundPlayback]);

  return {
    playerRef,
    videoId: currentSong?.id,
    play: isPlaying || pendingPlay,
    loadingTrack: pendingPlay && !isPlaying,
    onReady,
    onChangeState,
    onError,
  };
}
