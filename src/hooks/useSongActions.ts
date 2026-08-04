/**
 * useSongActions - the single place every "do something with a song" button is
 * wired. Used by SongRow, Card menus, Now Playing, Album/Artist screens. Keeps
 * playback, library, and recommendation calls consistent across the app.
 */

import { useCallback } from 'react';

import { resolveYouTubeAudioUrl } from '@/api/youtube';
import { useDownloadStore } from '@/store/downloadStore';
import { usePlayerStore } from '@/store/playerStore';
import { useRecommendationStore } from '@/store/recommendationStore';
import type { Song } from '@/types';

export function useSongActions() {
  const playSong = usePlayerStore((s) => s.playSong);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const getLocalSong = useDownloadStore((s) => s.getLocalSong);
  const songRadio = useRecommendationStore((s) => s.songRadio);

  const localize = useCallback((song: Song) => getLocalSong(song), [getLocalSong]);
  const localizeContext = useCallback(
    (context?: Song[]) => context?.map((song) => getLocalSong(song)),
    [getLocalSong],
  );

  const prepareForNativePlayback = useCallback(
    async (song: Song): Promise<Song> => {
      const localSong = localize(song);
      if (localSong.localUri || localSong.audioUrl) return localSong;

      const audioUrl = await resolveYouTubeAudioUrl(localSong.id);
      return audioUrl ? { ...localSong, audioUrl } : localSong;
    },
    [localize],
  );

  /** Play a song, optionally within a context queue (album, shelf, search). */
  const play = useCallback(
    async (song: Song, context?: Song[]) => {
      const playableSong = await prepareForNativePlayback(song);
      const queue = localizeContext(context)?.map((item) =>
        item.id === playableSong.id ? playableSong : item,
      );
      playSong(playableSong, queue);
    },
    [localizeContext, playSong, prepareForNativePlayback],
  );

  const playNext = useCallback((song: Song) => addToQueue(localize(song), true), [addToQueue, localize]);
  const queue = useCallback((song: Song) => addToQueue(localize(song), false), [addToQueue, localize]);

  /** Build a radio queue around the seed and start playing it immediately. */
  const startRadio = useCallback(
    async (seed: Song) => {
      const localSeed = localize(seed);
      playSong(localSeed, [localSeed]);
      const recs = await songRadio(seed);
      const localRecs = localizeContext(recs) ?? recs;
      if (localRecs.length > 0) playQueue([localSeed, ...localRecs], 0);
    },
    [localize, localizeContext, playSong, playQueue, songRadio],
  );

  return { play, playNext, queue, startRadio };
}