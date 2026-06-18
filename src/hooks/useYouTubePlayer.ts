/**
 * useYouTubePlayer — the imperative glue between playerStore and the single
 * <YoutubePlayer> instance owned by PlayerHost.
 *
 * Responsibilities:
 *  - Hold the player ref.
 *  - Poll getCurrentTime() once per second while playing and write it to the store.
 *  - React to seek requests (seekToken) by calling the imperative seekTo().
 *  - Translate player state-change events into store transitions
 *    (buffering, ended -> handleTrackEnd, playing/paused sync).
 *  - Wait for real song content (not a pre-roll ad) before confirming playback.
 *
 * It returns the props/handlers PlayerHost spreads onto <YoutubePlayer>.
 */

import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import type { PLAYER_STATES, YoutubeIframeRef } from 'react-native-youtube-iframe';

import { useListeningStore } from '@/store/listeningStore';
import { usePlayerStore } from '@/store/playerStore';
import type { Song } from '@/types';

const LOAD_POLL_MS = 400;
const LOAD_POLL_MAX = 45; // ~18 s — enough for a skippable ad + buffer

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Pre-roll ads are usually much shorter than the requested music video. */
function isLikelyAd(playerDuration: number, song: Song): boolean {
  const expected = song.durationSeconds;
  if (playerDuration <= 0) return true;
  if (expected == null || expected <= 0) return playerDuration < 45;
  if (expected <= 90) return false;
  return playerDuration < Math.min(90, expected * 0.35);
}

/** True when the iframe reports a duration that matches the track metadata. */
function isContentReady(playerDuration: number, song: Song): boolean {
  if (playerDuration <= 0) return false;

  const expected = song.durationSeconds;
  if (expected == null || expected <= 0) {
    // No metadata — treat anything long enough as the real video.
    return playerDuration >= 45;
  }

  if (isLikelyAd(playerDuration, song)) return false;

  const tolerance = Math.max(25, expected * 0.12);
  return Math.abs(playerDuration - expected) <= tolerance;
}

export interface UseYouTubePlayer {
  playerRef: React.RefObject<YoutubeIframeRef | null>;
  videoId: string | undefined;
  /** Drives playVideo / pauseVideo on the iframe. */
  play: boolean;
  /** True while a new track is loading — PlayerHost.web cues instead of autoplaying. */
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

  /** Bumps when the track changes so in-flight load polls are ignored. */
  const loadPollEpoch = useRef(0);
  const loadPollRunning = useRef(false);

  useEffect(() => {
    loadPollEpoch.current += 1;
    loadPollRunning.current = false;
  }, [currentSong?.id]);

  const confirmPlaybackWhenReady = useCallback(async () => {
    if (loadPollRunning.current) return;
    loadPollRunning.current = true;
    const epoch = loadPollEpoch.current;

    try {
      for (let attempt = 0; attempt < LOAD_POLL_MAX; attempt += 1) {
        if (epoch !== loadPollEpoch.current) return;

        const store = usePlayerStore.getState();
        if (!store.pendingPlay) return;

        const song = store.currentSong();
        const ref = playerRef.current;
        if (!song || !ref) return;

        let playerDuration = 0;
        try {
          playerDuration = await ref.getDuration();
        } catch {
          /* player not ready */
        }

        if (epoch !== loadPollEpoch.current) return;

        if (isContentReady(playerDuration, song)) {
          setDuration(playerDuration);
          setBuffering(false);
          confirmPlay();
          setIsPlaying(true);
          return;
        }

        setBuffering(true);

        if (isLikelyAd(playerDuration, song)) {
          // Pre-roll ad — keep the iframe playing but don't confirm yet.
          await sleep(LOAD_POLL_MS);
          continue;
        }

        // Still buffering the main video.
        await sleep(LOAD_POLL_MS);
      }

      // Timed out — start anyway so a slow network doesn't block forever.
      const store = usePlayerStore.getState();
      if (!store.pendingPlay || epoch !== loadPollEpoch.current) return;

      const ref = playerRef.current;
      if (ref) {
        try {
          const seconds = await ref.getDuration();
          if (seconds > 0) setDuration(seconds);
        } catch {
          /* ignore */
        }
      }

      setBuffering(false);
      confirmPlay();
      setIsPlaying(true);
    } finally {
      loadPollRunning.current = false;
    }
  }, [confirmPlay, setBuffering, setDuration, setIsPlaying]);

  // --- Position polling (1s cadence) while playing -------------------------
  useEffect(() => {
    if (!isPlaying || !currentSong) return;

    const interval = setInterval(() => {
      useListeningStore.getState().addSeconds(1);
      const ref = playerRef.current;
      if (!ref) return;
      ref
        .getCurrentTime()
        .then((seconds) => setPosition(seconds))
        .catch(() => {
          /* player not ready yet — ignore */
        });
    }, 1000);

    return () => clearInterval(interval);
  }, [isPlaying, currentSong, setPosition]);

  // --- Seek handling -------------------------------------------------------
  const lastSeekToken = useRef(seekToken);
  useEffect(() => {
    if (seekToken === lastSeekToken.current) return;
    lastSeekToken.current = seekToken;
    playerRef.current?.seekTo(seekTarget, true);
  }, [seekToken, seekTarget]);

  // --- Event handlers ------------------------------------------------------
  const onReady = useCallback(() => {
    const store = usePlayerStore.getState();
    if (!store.pendingPlay) {
      setBuffering(false);
    }

    const ref = playerRef.current;
    if (!ref || store.pendingPlay) return;

    ref
      .getDuration()
      .then((seconds) => {
        if (seconds > 0) setDuration(seconds);
      })
      .catch(() => {
        /* ignore */
      });
  }, [setBuffering, setDuration]);

  const onChangeState = useCallback(
    (state: PLAYER_STATES) => {
      const storePending = usePlayerStore.getState().pendingPlay;

      switch (state) {
        case 'buffering':
          setBuffering(true);
          break;

        case 'video cued':
          if (storePending) {
            setBuffering(true);
          }
          break;

        case 'playing':
          if (storePending) {
            // YouTube may fire "playing" during a pre-roll ad — wait for real content.
            setBuffering(true);
            void confirmPlaybackWhenReady();
            break;
          }
          setBuffering(false);
          confirmPlay();
          setIsPlaying(true);
          break;

        case 'paused':
          if (storePending) break;
          if (AppState.currentState === 'active') {
            setIsPlaying(false);
          }
          break;

        case 'ended':
          if (storePending) {
            // Pre-roll finished — YouTube will start the music video next.
            setBuffering(true);
            void confirmPlaybackWhenReady();
            break;
          }
          setBuffering(false);
          handleTrackEnd();
          break;

        default:
          break;
      }
    },
    [setBuffering, setIsPlaying, handleTrackEnd, confirmPlay, confirmPlaybackWhenReady],
  );

  const onError = useCallback(
    (_error: string) => {
      setBuffering(false);
      handleTrackEnd();
    },
    [setBuffering, handleTrackEnd],
  );

  // --- Background resume ---------------------------------------------------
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
    // While loading, keep the iframe fetching media but defer isPlaying until ready.
    play: isPlaying || pendingPlay,
    loadingTrack: pendingPlay && !isPlaying,
    onReady,
    onChangeState,
    onError,
  };
}
