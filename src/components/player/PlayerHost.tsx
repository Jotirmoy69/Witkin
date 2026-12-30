/**
 * PlayerHost - one Expo Audio player that stays mounted for the whole session,
 * so the lock-screen controls survive track changes. It loads each song's audio
 * (downloaded file, JioSaavn link, or cached YouTube audio) and mirrors the
 * player store.
 */

import { requestNotificationPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { prefetchAudio, resolvePlayableUri } from '@/lib/audioCache';
import { useListeningStore } from '@/store/listeningStore';
import { usePlayerStore } from '@/store/playerStore';
import { toast } from '@/store/toastStore';

function setPlayerVolume(player: { volume: number }, nextVolume: number) {
  player.volume = nextVolume;
}

export function PlayerHost() {
  const player = useAudioPlayer(null, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const currentSong = usePlayerStore((s) => s.currentSong());
  const nextSong = usePlayerStore((s) => s.queue[s.currentIndex + 1]);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const pendingPlay = usePlayerStore((s) => s.pendingPlay);
  const playbackNonce = usePlayerStore((s) => s.playbackNonce);
  const volume = usePlayerStore((s) => s.volume);
  const playbackRate = usePlayerStore((s) => s.playbackRate);
  const seekToken = usePlayerStore((s) => s.seekToken);

  /** ID of the song whose audio is in the player; status for any other is stale. */
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const songRef = useRef(currentSong);
  const lastSeekToken = useRef(seekToken);
  const wasPlaying = useRef(false);
  const wasFinished = useRef(false);
  const failedNonce = useRef(-1);
  const songId = currentSong?.id ?? null;
  const ready = songId !== null && loadedId === songId;

  useEffect(() => {
    songRef.current = currentSong;
  });

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void (async () => {
      await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' });
      if (Platform.OS === 'android') await requestNotificationPermissionsAsync();
    })();
  }, []);

  // Load on every new track; `playbackNonce` also retries or restarts one.
  useEffect(() => {
    const song = songRef.current;
    let active = true;
    player.pause();
    setLoadedId(null);
    if (!song) return;
    usePlayerStore.getState().setBuffering(true);

    resolvePlayableUri(song).then(
      (uri) => {
        if (!active) return;
        const state = usePlayerStore.getState();
        wasPlaying.current = false;
        wasFinished.current = false;
        player.replace({ uri, name: song.title });
        state.setDuration(song.durationSeconds ?? 0);
        player.setActiveForLockScreen(
          true,
          { title: song.title, artist: song.artist, artworkUrl: song.thumbnail },
          { showSeekForward: true, showSeekBackward: true },
        );
        setLoadedId(song.id);
        if (state.pendingPlay || state.isPlaying) player.play();
      },
      (error: unknown) => {
        if (!active) return;
        console.warn('Audio fetch failed', error);
        toast.error(`Could not load "${song.title}".`);
        usePlayerStore.setState({ isPlaying: false, pendingPlay: false, isBuffering: false });
      },
    );
    return () => {
      active = false;
    };
  }, [songId, playbackNonce, player]);

  // Fetch the following track early so skipping to it is instant.
  useEffect(() => {
    if (ready && nextSong) prefetchAudio(nextSong);
  }, [ready, nextSong]);

  useEffect(() => {
    if (!ready) return;
    if (pendingPlay || isPlaying) player.play();
    else player.pause();
  }, [ready, isPlaying, pendingPlay, player]);

  useEffect(() => {
    setPlayerVolume(player, volume / 100);
  }, [player, volume, ready]);

  useEffect(() => {
    player.setPlaybackRate(playbackRate);
  }, [player, playbackRate, ready]);

  useEffect(() => {
    if (seekToken === lastSeekToken.current) return;
    lastSeekToken.current = seekToken;
    void player.seekTo(usePlayerStore.getState().seekTarget).then(() => {
      // Repeat-one seeks a finished track back to the start, so restart it.
      if (usePlayerStore.getState().isPlaying) player.play();
    });
  }, [player, seekToken]);

  // Player → store. Act on changes only, so a stale status cannot undo a tap.
  useEffect(() => {
    if (!ready) return;
    const state = usePlayerStore.getState();
    state.setPosition(status.currentTime);
    if (status.duration > 0) state.setDuration(status.duration);
    state.setBuffering(status.isBuffering || (state.pendingPlay && !status.playing));

    if (status.playing && state.pendingPlay) {
      toast.dismiss();
      state.confirmPlay();
    } else if (status.playing !== wasPlaying.current && !status.isBuffering && !status.didJustFinish) {
      // Paused or resumed from outside the app (lock screen, headphones, a call).
      if (!state.pendingPlay && status.playing !== state.isPlaying) state.setIsPlaying(status.playing);
    }
    if (!status.isBuffering) wasPlaying.current = status.playing;

    if (status.didJustFinish && !wasFinished.current) state.handleTrackEnd();
    wasFinished.current = status.didJustFinish;

    if (status.error && failedNonce.current !== playbackNonce) {
      failedNonce.current = playbackNonce;
      toast.error('This song could not be played.');
      state.next();
    }
  }, [ready, status, playbackNonce]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => useListeningStore.getState().addSeconds(1), 1000);
    return () => clearInterval(interval);
  }, [isPlaying]);

  return null;
}
