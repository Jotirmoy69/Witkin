/** One list out of the radios of several songs. */

import type { Song } from '@/types';

/** The same song has a different id on each upload, so titles are compared too. */
export const plainTitle = (song: Song) => song.title.split(/ \(| \[| - | \|/)[0].trim().toLowerCase();

/**
 * Takes turns between the radios. The first one, of the song that plays now, gets every
 * other turn, so the queue follows it most while the others stay in the mix.
 */
export function mixRadios(radios: Song[][], not: Song[], count: number): Song[] {
  const ids = new Set(not.map((s) => s.id));
  const titles = new Set(not.map(plainTitle));
  const left = radios.map((songs) => [...songs]);
  const turn = (songs: Song[] | undefined): Song | null => {
    for (let song = songs?.shift(); song; song = songs?.shift()) {
      if (ids.has(song.id) || titles.has(plainTitle(song))) continue;
      ids.add(song.id);
      titles.add(plainTitle(song));
      return song;
    }
    return null;
  };

  const mix: Song[] = [];
  let other = 1;
  while (mix.length < count && left.some((songs) => songs.length > 0)) {
    for (const songs of [left[0], left[other]]) {
      const song = mix.length < count ? turn(songs) : null;
      if (song) mix.push(song);
    }
    other = other + 1 < left.length ? other + 1 : 1;
  }
  return mix;
}
