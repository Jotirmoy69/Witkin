/**
 * useSongActions — the single place every "do something with a song" button is
 * wired. Used by SongRow, Card menus, Now Playing, Album/Artist screens. Keeps
 * playback, library, and recommendation calls consistent across the app.
 */

import { useCallback } from 'react';

import { usePlayerStore } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useRecommendationStore } from '@/store/recommendationStore';
import type { Song } from '@/types';

export function useSongActions() {
  const playSong = usePlayerStore((s) => s.playSong);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const songRadio = useRecommendationStore((s) => s.songRadio);

  /** Play a song, optionally within a context queue (album, shelf, search). */
  const play = useCallback(
    (song: Song, context?: Song[]) => playSong(song, context),
    [playSong],
  );

  const playNext = useCallback((song: Song) => addToQueue(song, true), [addToQueue]);
  const queue = useCallback((song: Song) => addToQueue(song, false), [addToQueue]);
  const like = useCallback((song: Song) => toggleLike(song), [toggleLike]);

  /** Build a radio queue around the seed and start playing it immediately. */
  const startRadio = useCallback(
    async (seed: Song) => {
      playSong(seed, [seed]); // start the seed right away for responsiveness
      const recs = await songRadio(seed);
      if (recs.length > 0) playQueue([seed, ...recs], 0);
    },
    [playSong, playQueue, songRadio],
  );

  return { play, playNext, queue, like, startRadio };
}
