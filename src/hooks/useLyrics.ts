/**
 * Lyrics for a song, kept on the phone once found so they show offline.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { UNKNOWN_ARTIST } from '@/lib/localSong';
import { fetchLyrics, LyricsServiceError, type Lyrics } from '@/lib/lyrics';
import type { Song } from '@/types';

export type LyricsState =
  | { status: 'loading' | 'missing' | 'offline' | 'error' }
  | { status: 'ready'; lyrics: Lyrics };

const keyOf = (song: Song) => `witkin-lyrics:${song.source ?? 'youtube'}:${song.id}`;
const pending = new Map<string, Promise<Lyrics | null>>();

/** Saved lyrics, or fetched and saved. Null when there are none. */
export function loadLyrics(song: Song): Promise<Lyrics | null> {
  const key = keyOf(song);
  let request = pending.get(key);
  if (!request) {
    request = (async () => {
      const saved = await AsyncStorage.getItem(key).catch(() => null);
      if (saved) return JSON.parse(saved) as Lyrics;
      // A stand-in artist name would only spoil the search.
      const { lyrics, complete } = await fetchLyrics(song.artist === UNKNOWN_ARTIST ? { ...song, artist: '' } : song);
      if (lyrics && complete) await AsyncStorage.setItem(key, JSON.stringify(lyrics)).catch(() => {});
      return lyrics;
    })().finally(() => pending.delete(key));
    pending.set(key, request);
  }
  return request;
}

export function useLyrics(song: Song): LyricsState & { retry: () => void } {
  const key = keyOf(song);
  const [attempt, setAttempt] = useState(0);
  const request = `${key}#${attempt}`;
  const [result, setResult] = useState<{ request: string; state: LyricsState }>();

  useEffect(() => {
    let current = true;
    const settle = (state: LyricsState) => {
      if (current) setResult({ request, state });
    };
    loadLyrics(song).then(
      (lyrics) => settle(lyrics ? { status: 'ready', lyrics } : { status: 'missing' }),
      (error) => settle({ status: error instanceof LyricsServiceError ? 'error' : 'offline' }),
    );
    return () => {
      current = false;
    };
    // The request names the song; a new object for the same song is not a new request.
  }, [request]); // eslint-disable-line react-hooks/exhaustive-deps

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // An answer for the previous song is never shown for this one.
  const state: LyricsState = result?.request === request ? result.state : { status: 'loading' };
  return { ...state, retry };
}
