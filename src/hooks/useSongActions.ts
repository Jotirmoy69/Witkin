/**
 * useSongActions - the single place every "do something with a song" button is
 * wired. Used by SongRow, Card menus, Now Playing, Album/Artist screens. Keeps
 * playback, library, and recommendation calls consistent across the app.
 */

import { useCallback } from 'react';

import { busy } from '@/store/busyStore';
import { useDownloadStore } from '@/store/downloadStore';
import { usePlayerStore } from '@/store/playerStore';
import { useRecommendationStore } from '@/store/recommendationStore';
import { toast } from '@/store/toastStore';
import type { Song } from '@/types';

export function useSongActions() {
  const playSong = usePlayerStore((s) => s.playSong);
  const appendToQueue = usePlayerStore((s) => s.appendToQueue);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const getLocalSong = useDownloadStore((s) => s.getLocalSong);
  const songRadio = useRecommendationStore((s) => s.songRadio);

  const localize = useCallback((song: Song) => getLocalSong(song), [getLocalSong]);
  const localizeContext = useCallback(
    (context?: Song[]) => context?.map((song) => getLocalSong(song)),
    [getLocalSong],
  );

  /** Play a song, optionally within a context queue (album, shelf, search). */
  const play = useCallback(
    (song: Song, context?: Song[]) => {
      const playableSong = localize(song);
      const queue = localizeContext(context)?.map((item) =>
        item.id === playableSong.id ? playableSong : item,
      );
      playSong(playableSong, queue);
      if (!queue || queue.length < 2) useRecommendationStore.getState().picked(playableSong);
    },
    [localize, localizeContext, playSong],
  );

  /** Queue a song and say what happened; the queue itself is on another screen. */
  const enqueue = useCallback(
    (song: Song, next: boolean) => {
      const current = usePlayerStore.getState().currentSong();
      if (current?.id === song.id) return toast.info('This song is already playing.');
      addToQueue(localize(song), next);
      if (current) toast.info(next ? 'Playing next.' : 'Added to queue.');
    },
    [addToQueue, localize],
  );
  const playNext = useCallback((song: Song) => enqueue(song, true), [enqueue]);
  const queue = useCallback((song: Song) => enqueue(song, false), [enqueue]);

  /** Build a radio queue around the seed and start playing it immediately. */
  const startRadio = useCallback(
    async (seed: Song) => {
      const localSeed = localize(seed);
      playSong(localSeed, [localSeed]);
      busy.set('radio', 'Loading');
      const recs = await songRadio(seed).finally(() => busy.done('radio'));
      const localRecs = localizeContext(recs) ?? recs;
      if (recs.length === 0) return toast.error('Could not find similar songs. Try again later.');
      // Add behind the seed, which is already playing.
      if (usePlayerStore.getState().currentSong()?.id === seed.id) appendToQueue(localRecs);
    },
    [localize, localizeContext, playSong, appendToQueue, songRadio],
  );

  return { play, playNext, queue, startRadio };
}