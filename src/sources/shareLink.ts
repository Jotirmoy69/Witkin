/** What gets shared for a song. No React Native imports, so it can be tested in Node. */

import { jiosaavnPage } from './jiosaavn';

interface Shareable {
  id: string;
  /** Missing means YouTube. */
  source?: 'youtube' | 'jiosaavn';
  title: string;
  artist: string;
}

export async function songLink(song: Shareable, signal?: AbortSignal): Promise<string> {
  if (song.source === 'jiosaavn') return jiosaavnPage(song.id, signal);
  return `https://music.youtube.com/watch?v=${encodeURIComponent(song.id)}`;
}

export async function shareText(song: Shareable, signal?: AbortSignal): Promise<string> {
  return `${song.title} - ${song.artist}\n${await songLink(song, signal)}`;
}
