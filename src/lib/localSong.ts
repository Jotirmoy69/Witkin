/**
 * The pure half of "On this phone": turns the media store's audio files into
 * songs. Type imports only, so scripts can test it under node.
 */

import type { Song } from '@/types';

export const UNKNOWN_ARTIST = 'Unknown artist';

/** Anything shorter is taken for a ringtone or a notification sound. */
export const MIN_SECONDS = 45;

const PREFIX = 'local:';

/** What the media store says about one audio file. */
export interface AudioFile {
  /** Content URI, which the player opens as it is. */
  id: string;
  filename: string | null;
  /** Milliseconds, or null when the phone does not know. */
  duration: number | null;
}

/** A local song's id holds its address, so a copy that lost `localUri` still plays. */
export const localUriOf = (song: Pick<Song, 'id' | 'localUri'>) => song.localUri ?? song.id.slice(PREFIX.length);

/** Android adds " (1)" to a second file of the same name. */
export const sameFileName = (name: string) => name.replace(/ \(\d+\)(?=\.[^.]+$)/, '').toLowerCase();

const clock = (seconds: number) => {
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(seconds % 60)}` : `${m}:${two(seconds % 60)}`;
};

/**
 * The media store gives no tags here, only the file name. Most files are named
 * "Artist - Title"; the app's own copies are "Title - Artist".
 */
function names(filename: string, ownCopy: boolean): { title: string; artist: string } {
  const base = filename.replace(/\.[^.]+$/, '');
  const clean = base
    .replace(/_+/g, ' ')
    // A leading track number: "01 - ", "01. ".
    .replace(/^\s*\d{1,3}(\s*\.|\s+-)\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const parts = clean.split(' - ');
  if (parts.length < 2) return { title: clean || base, artist: UNKNOWN_ARTIST };
  return ownCopy
    ? { title: parts.slice(0, -1).join(' - '), artist: parts[parts.length - 1] }
    : { title: parts.slice(1).join(' - '), artist: parts[0] };
}

export function toLocalSong(file: AudioFile, ownCopy = false): Song {
  const seconds = file.duration ? Math.round(file.duration / 1000) : null;
  return {
    ...names(file.filename ?? 'Audio file', ownCopy),
    id: PREFIX + file.id,
    source: 'local',
    localUri: file.id,
    thumbnail: '',
    duration: seconds ? clock(seconds) : '',
    durationSeconds: seconds,
  };
}

/**
 * The songs to list, by title. Short clips are left out, as are the Music folder
 * copies of songs the app still has as downloads.
 */
export function toLocalSongs(files: AudioFile[], downloadedNames: string[], ownCopyIds: Set<string>): Song[] {
  const downloaded = new Set(downloadedNames.map(sameFileName));
  return files
    .filter((file) => file.duration === null || file.duration >= MIN_SECONDS * 1000)
    .filter((file) => !file.filename || !downloaded.has(sameFileName(file.filename)))
    .map((file) => toLocalSong(file, ownCopyIds.has(file.id)))
    .sort((a, b) => a.title.localeCompare(b.title));
}
