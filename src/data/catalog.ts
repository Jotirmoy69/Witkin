/**
 * Curated seed catalog — real YouTube music video ids so the Home screen plays
 * actual audio out of the box (no API call needed to populate it). Durations are
 * pre-filled from public metadata; the player reports the authoritative value
 * once a track loads.
 */

import type { Song } from '@/types';

function thumb(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

function song(id: string, title: string, artist: string, duration: string, seconds: number): Song {
  return { id, title, artist, thumbnail: thumb(id), duration, durationSeconds: seconds };
}

/** Recently played — horizontal scroll row on Home. */
export const recentlyPlayed: Song[] = [
  song('jfKfPfyJRdk', 'lofi hip hop radio', 'Lofi Girl', '0:00', 0),
  song('5qap5aO4i9A', 'Chillhop Essentials', 'Chillhop Music', '0:00', 0),
  song('1ZYbU82GVz4', 'Weightless', 'Marconi Union', '8:08', 488),
  song('DWcJFNfaw9c', 'Daylight', 'David Kushner', '3:32', 212),
  song('lTRiuFIWV54', "Snowman", 'Sia', '4:23', 263),
  song('TUVcZfQe-Kw', 'Sunflower', 'Post Malone, Swae Lee', '2:38', 158),
];

/** Featured — a single large hero card on Home. */
export const featured: Song = song(
  'V1Pl8CzNzCw',
  'Experience',
  'Ludovico Einaudi',
  '5:15',
  315,
);

/** Recommended — vertical list on Home. */
export const recommended: Song[] = [
  song('4NRXx6U8ABQ', 'The Nights', 'Avicii', '2:56', 176),
  song('JGwWNGJdvx8', 'Shape of You', 'Ed Sheeran', '3:53', 233),
  song('RgKAFK5djSk', 'See You Again', 'Wiz Khalifa ft. Charlie Puth', '3:49', 229),
  song('kJQP7kiw5Fk', 'Despacito', 'Luis Fonsi ft. Daddy Yankee', '4:41', 281),
  song('OPf0YbXqDm0', 'Uptown Funk', 'Mark Ronson ft. Bruno Mars', '4:30', 270),
  song('hT_nvWreIhg', 'Counting Stars', 'OneRepublic', '4:43', 283),
  song('09R8_2nJtjg', 'Sugar', 'Maroon 5', '5:01', 301),
  song('CevxZvSJLk8', 'Roar', 'Katy Perry', '3:43', 223),
];
