/**
 * useBackgroundAudio — native audio session + lock-screen transport wired to playerStore.
 *
 * Uses a silent keeper track so expo-audio's media service binds on dev/production
 * builds. Skips lock-screen APIs in Expo Go where the config plugin isn't applied.
 */

import Constants, { ExecutionEnvironment } from 'expo-constants';
import {
  requestNotificationPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
} from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { usePlayerStore } from '@/store/playerStore';

const SILENT = require('../../assets/audio/silent.wav');

/** expo-audio foreground service requires a dev/production build — not Expo Go. */
function isLockScreenSupported() {
  if (Platform.OS === 'web') return false;
  return Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
}

export function useBackgroundAudio() {
  const currentSong = usePlayerStore((s) => s.currentSong());
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const setIsPlaying = usePlayerStore((s) => s.setIsPlaying);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);

  const keeper = useAudioPlayer(SILENT);
  const syncingFromApp = useRef(false);
  const lockScreenActive = useRef(false);
  const lastKeeperTime = useRef(0);
  const lastKeeperWall = useRef(0);
  /** Ignore keeper playback events briefly after app-driven transport changes. */
  const transportLockUntil = useRef(0);
  const [audioReady, setAudioReady] = useState(false);

  const lockTransport = (ms = 600) => {
    transportLockUntil.current = Date.now() + ms;
    syncingFromApp.current = true;
    setTimeout(() => {
      syncingFromApp.current = false;
    }, ms);
  };

  useEffect(() => {
    if (Platform.OS === 'web') return;

    keeper.loop = true;
    keeper.volume = 0;

    void (async () => {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'doNotMix',
      });

      if (Platform.OS === 'android' && isLockScreenSupported()) {
        await requestNotificationPermissionsAsync();
      }

      setAudioReady(true);
    })();
  }, [keeper]);

  // Mirror app transport → keeper (drives lock-screen play state + Android service).
  useEffect(() => {
    if (Platform.OS === 'web' || !audioReady) return;

    lockTransport(600);

    if (isPlaying) {
      keeper.play();
    } else {
      keeper.pause();
    }
  }, [keeper, isPlaying, audioReady]);

  // Lock-screen / notification play-pause → playerStore (and YouTube via play prop).
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription = keeper.addListener('playbackStatusUpdate', (status) => {
      if (syncingFromApp.current || Date.now() < transportLockUntil.current) {
        lastKeeperTime.current = status.currentTime;
        lastKeeperWall.current = Date.now();
        return;
      }

      const store = usePlayerStore.getState();
      if (store.currentIndex < 0) return;

      const now = Date.now();
      const wallDelta = (now - lastKeeperWall.current) / 1000;
      const timeDelta = status.currentTime - lastKeeperTime.current;
      lastKeeperWall.current = now;
      lastKeeperTime.current = status.currentTime;

      // Lock-screen skip buttons seek ±10s on the keeper — map to next/previous track.
      if (lockScreenActive.current && wallDelta < 2 && Math.abs(timeDelta - wallDelta) > 7) {
        if (timeDelta > wallDelta + 7) next();
        else if (timeDelta < wallDelta - 7) previous();
        return;
      }

      if (status.playing !== store.isPlaying) {
        setIsPlaying(status.playing);
      }
    });

    return () => subscription.remove();
  }, [keeper, setIsPlaying, next, previous]);

  // Activate lock-screen metadata while a track is playing.
  useEffect(() => {
    if (Platform.OS === 'web' || !audioReady || !isLockScreenSupported()) return;

    if (!isPlaying || !currentSong) {
      if (lockScreenActive.current) {
        keeper.clearLockScreenControls();
        lockScreenActive.current = false;
      }
      return;
    }

    if (!lockScreenActive.current) {
      keeper.setActiveForLockScreen(
        true,
        {
          title: currentSong.title,
          artist: currentSong.artist,
          artworkUrl: currentSong.thumbnail,
        },
        { showSeekForward: true, showSeekBackward: true },
      );
      lockScreenActive.current = true;
      return;
    }

    keeper.updateLockScreenMetadata({
      title: currentSong.title,
      artist: currentSong.artist,
      artworkUrl: currentSong.thumbnail,
    });
  }, [keeper, audioReady, isPlaying, currentSong]);

}
