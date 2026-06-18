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
 *  - Resolve the authoritative duration on ready.
 *
 * It returns the props/handlers PlayerHost spreads onto <YoutubePlayer>.
 */

import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import type { PLAYER_STATES, YoutubeIframeRef } from 'react-native-youtube-iframe';

import { useListeningStore } from '@/store/listeningStore';
import { usePlayerStore } from '@/store/playerStore';

export interface UseYouTubePlayer {
  playerRef: React.RefObject<YoutubeIframeRef | null>;
  videoId: string | undefined;
  play: boolean;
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

  // --- Position polling (1s cadence) while playing -------------------------
  useEffect(() => {
    if (!isPlaying || !currentSong) return;

    const interval = setInterval(() => {
      // Accrue lifetime listening time (persisted) — one wall-clock second per tick.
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
  // Skip the initial mount (token 0) so we don't force a seek to 0 on first load.
  const lastSeekToken = useRef(seekToken);
  useEffect(() => {
    if (seekToken === lastSeekToken.current) return;
    lastSeekToken.current = seekToken;
    playerRef.current?.seekTo(seekTarget, true);
  }, [seekToken, seekTarget]);

  // --- Event handlers ------------------------------------------------------
  const onReady = useCallback(() => {
    setBuffering(false);
    const ref = playerRef.current;
    if (!ref) return;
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
      switch (state) {
        case 'buffering':
          setBuffering(true);
          break;
        case 'playing':
          setBuffering(false);
          // If a track was requested (pendingPlay), confirm it now — the video
          // has buffered enough for YouTube to start playing.
          confirmPlay();
          setIsPlaying(true);
          break;
        case 'paused':
          // Ignore auto-pause when backgrounded — YouTube pauses the iframe on
          // lock screen / app switch even though the user didn't tap pause.
          if (AppState.currentState === 'active') {
            setIsPlaying(false);
          }
          break;
        case 'ended':
          setBuffering(false);
          handleTrackEnd();
          break;
        default:
          break;
      }
    },
    [setBuffering, setIsPlaying, handleTrackEnd, confirmPlay],
  );

  const onError = useCallback(
    (_error: string) => {
      // A dead/blocked video shouldn't freeze the queue — skip to the next track.
      setBuffering(false);
      handleTrackEnd();
    },
    [setBuffering, handleTrackEnd],
  );

  // --- Background resume ---------------------------------------------------
  // YouTube's iframe player often auto-pauses when the app backgrounds or the
  // screen locks. Nudge playback back on via a seek + play-state reassertion.
  const resumeBackgroundPlayback = useCallback(() => {
    const { isPlaying: playing, currentIndex } = usePlayerStore.getState();
    if (!playing || currentIndex < 0) return;

    const ref = playerRef.current;
    if (!ref) return;

    void ref.getCurrentTime().then((seconds) => {
      ref.seekTo(seconds, true);
    });

    setTimeout(() => {
      if (usePlayerStore.getState().isPlaying) {
        setIsPlaying(true);
      }
    }, 300);
  }, [setIsPlaying]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        resumeBackgroundPlayback();
        return;
      }

      if (nextState === 'active') {
        resumeBackgroundPlayback();
      }
    });

    return () => subscription.remove();
  }, [resumeBackgroundPlayback]);

  return {
    playerRef,
    videoId: currentSong?.id,
    // Pass true when either actively playing OR waiting for the video to load
    // so the YouTube player starts buffering immediately on track selection.
    play: isPlaying || pendingPlay,
    onReady,
    onChangeState,
    onError,
  };
}
