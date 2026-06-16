import { thumbnailFor } from '@/api/youtube';
import type { Song } from '@/types';

function track(id: string, title: string, artist: string, duration: string): Song {
  const seconds = parseDuration(duration);
  return {
    id,
    title,
    artist,
    thumbnail: thumbnailFor(id),
    duration,
    durationSeconds: seconds,
  };
}

function parseDuration(duration: string): number {
  const parts = duration.split(':').map((part) => Number(part));
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

const CRY_FOR_ME_RESULTS: Song[] = [
  track('jfKfPfyJRdk', 'The Weeknd - Cry For Me (Official Music Video)', 'TheWeekndVEVO', '4:06'),
  track('5qap5aO4i9A', 'The Weeknd - Cry For Me (Audio)', 'TheWeekndVEVO', '3:45'),
  track('1ZYbU82GVz4', 'The Weeknd - Cry For Me (Lyrics)', 'Pizza Music', '3:45'),
  track('DWcJFNfaw9c', 'The Weeknd - Cry For Me (Lyrics)', 'Vibe Music', '3:45'),
  track('lTRiuFIWV54', "TWICE 'CRY FOR ME' Choreography - 2", 'TWICE', '3:30'),
  track('TUVcZfQe-Kw', 'Cry For Me', 'The Weeknd - Topic', '3:45'),
  track('4NRXx6U8ABQ', '[4K] "CRY FOR ME" The Kelly Clarkson Show Full Performance', 'TWICE', '3:53'),
  track('JGwWNGJdvx8', "[Artist Of The Month] 'Cry for Me' covered by ITZY", 'Studio Choom [스튜디오 춤]', '3:17'),
];

const WEEKND_RESULTS: Song[] = [
  track('jfKfPfyJRdk', 'Cry for me', 'The Weeknd', '4:06'),
  track('5qap5aO4i9A', 'Die for You', 'The Weeknd', '3:45'),
  track('1ZYbU82GVz4', 'Timeless', 'The Weeknd', '3:45'),
  track('DWcJFNfaw9c', 'After Hours', 'The Weeknd', '3:32'),
  track('lTRiuFIWV54', 'Save Your Tears', 'The Weeknd', '3:30'),
  track('TUVcZfQe-Kw', 'Cry for me', 'The Weeknd', '3:45'),
  track('4NRXx6U8ABQ', 'Die for You', 'The Weeknd', '3:45'),
  track('JGwWNGJdvx8', 'Timeless', 'The Weeknd', '3:45'),
];

const DEFAULT_RESULTS: Song[] = [
  track('jfKfPfyJRdk', 'Cry for me', 'The Weeknd', '4:06'),
  track('5qap5aO4i9A', 'Die for You', 'The Weeknd', '3:45'),
  track('1ZYbU82GVz4', 'Timeless', 'The Weeknd', '3:45'),
  track('DWcJFNfaw9c', 'After Hours', 'The Weeknd', '3:32'),
  track('lTRiuFIWV54', 'Save Your Tears', 'The Weeknd', '3:30'),
  track('TUVcZfQe-Kw', 'Cry for me', 'The Weeknd', '3:45'),
  track('4NRXx6U8ABQ', 'Die for You', 'The Weeknd', '3:45'),
  track('JGwWNGJdvx8', 'Timeless', 'The Weeknd', '3:45'),
];

export function buildOfflineSearchResults(query: string): Song[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];

  if (trimmed.includes('cry for me')) return CRY_FOR_ME_RESULTS;
  if (trimmed.includes('weekend') || trimmed.includes('weeknd')) return WEEKND_RESULTS;

  return DEFAULT_RESULTS;
}
