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
  song('jfKfPfyJRdk', 'The Weeknd - Cry For Me (Official Music Video)', 'TheWeekndVEVO', '4:06', 246),
  song('5qap5aO4i9A', 'The Weeknd - Cry For Me (Audio)', 'TheWeekndVEVO', '3:45', 225),
  song('1ZYbU82GVz4', 'The Weeknd - Cry For Me (Lyrics)', 'Pizza Music', '3:45', 225),
  song('DWcJFNfaw9c', 'The Weeknd - Cry For Me (Lyrics)', 'Vibe Music', '3:45', 225),
  song('lTRiuFIWV54', "TWICE 'CRY FOR ME' Choreography - 2", 'TWICE', '3:30', 210),
  song('TUVcZfQe-Kw', 'Cry For Me', 'The Weeknd - Topic', '3:45', 225),
];

/** Featured — a single large hero card on Home. */
export const featured: Song = song(
  'V1Pl8CzNzCw',
  'The Weeknd - Cry For Me (Official Music Video)',
  'TheWeekndVEVO',
  '4:06',
  246,
);

/** Recommended — vertical list on Home. */
export const recommended: Song[] = [
  song('4NRXx6U8ABQ', 'Cry For Me', 'The Weeknd', '3:45', 225),
  song('JGwWNGJdvx8', 'Die For You', 'The Weeknd', '3:45', 225),
  song('RgKAFK5djSk', 'Timeless', 'The Weeknd', '3:30', 210),
  song('kJQP7kiw5Fk', 'After Hours', 'The Weeknd', '4:41', 281),
  song('OPf0YbXqDm0', 'Save Your Tears', 'The Weeknd', '4:30', 270),
  song('hT_nvWreIhg', 'Cry For Me', 'The Weeknd', '4:43', 283),
  song('09R8_2nJtjg', 'Die For You', 'The Weeknd', '5:01', 301),
  song('CevxZvSJLk8', 'Timeless', 'The Weeknd', '3:43', 223),
];
