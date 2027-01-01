/**
 * The pure half of listening statistics: how much of the gap between two looks
 * at the player was really heard, and how the totals are added up and ranked.
 * No imports, so scripts can test it under node.
 */

/** What the player was doing at one moment. */
export interface PlayerSample {
  at: number;
  id: string;
  /** Seconds into the song. */
  position: number;
  /** Song length in seconds, 0 while unknown. */
  duration: number;
  playing: boolean;
  rate: number;
}

export interface Heard {
  /** Listening time owed to the earlier sample's song. */
  before: number;
  /** Listening time owed to the later sample's song. */
  after: number;
  /** A new play began: another song, or this one came round again. */
  restarted: boolean;
}

/**
 * Time counts only as far as the song position really moved, and never beyond
 * the clock. So pauses, buffering and seeks add nothing, while a long gap in the
 * background is still counted in full.
 */
export function heardBetween(prev: PlayerSample, next: PlayerSample): Heard {
  const elapsed = Math.max(0, (next.at - prev.at) / 1000);
  const listened = (advance: number, rate: number) => Math.max(0, advance) / (rate > 0 ? rate : 1);
  const sameSong = prev.id === next.id;
  const wentBack = next.position < prev.position - 0.5;

  if (sameSong && !wentBack) {
    const heard = prev.playing || next.playing ? Math.min(elapsed, listened(next.position - prev.position, next.rate)) : 0;
    return { before: 0, after: heard, restarted: false };
  }

  // The earlier song gets its last stretch only if there was time to finish it.
  const remaining = prev.duration > 0 ? listened(prev.duration - prev.position, prev.rate) : Infinity;
  const finished = prev.playing && remaining <= elapsed + 1;
  // A seek backwards, not a new play.
  if (sameSong && !finished) return { before: 0, after: 0, restarted: false };

  const before = finished ? Math.min(elapsed, remaining) : 0;
  const after = prev.playing || next.playing ? Math.min(elapsed - before, listened(next.position, next.rate)) : 0;
  return { before, after, restarted: true };
}

/** A play counts after 30 seconds, or half of a shorter song. */
export function playThreshold(duration: number) {
  return duration > 0 ? Math.min(30, duration / 2) : 30;
}

export interface SongStat {
  id: string;
  source?: 'youtube' | 'jiosaavn' | 'local';
  title: string;
  artist: string;
  thumbnail: string;
  durationSeconds: number | null;
  audioUrl?: string;
  seconds: number;
  plays: number;
}

export interface ArtistStat {
  name: string;
  seconds: number;
  plays: number;
}

export interface StatsData {
  totalSeconds: number;
  /** Local date (YYYY-MM-DD) → seconds heard that day. */
  days: Record<string, number>;
  songs: Record<string, SongStat>;
  artists: Record<string, ArtistStat>;
  /** First day that has per-song detail. */
  since: string | null;
}

export type SongInfo = Omit<SongStat, 'seconds' | 'plays'>;

export const NO_STATS: StatsData = { totalSeconds: 0, days: {}, songs: {}, artists: {}, since: null };

const MAX_DAYS = 90;
const MAX_ENTRIES = 500;

export function dayKey(date: Date) {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The last `count` calendar days, oldest first, ending today. */
export function lastDays(days: Record<string, number>, count: number, now = new Date()) {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (count - 1 - i), 12);
    const key = dayKey(date);
    return { key, date, seconds: days[key] ?? 0 };
  });
}

function trimDays(days: Record<string, number>) {
  Object.keys(days)
    .sort()
    .slice(0, -MAX_DAYS)
    .forEach((key) => delete days[key]);
  return days;
}

/** Drop the least-heard entries once there are too many, never the one in use. */
function trim<T extends { seconds: number }>(entries: Record<string, T>, keep: string) {
  const keys = Object.keys(entries);
  if (keys.length <= MAX_ENTRIES) return entries;
  keys
    .filter((key) => key !== keep)
    .sort((a, b) => entries[a].seconds - entries[b].seconds)
    .slice(0, keys.length - MAX_ENTRIES)
    .forEach((key) => delete entries[key]);
  return entries;
}

/** Add listening time and plays, for a song when it is known. */
export function addListening(data: StatsData, seconds: number, plays: number, song?: SongInfo, now = new Date()): StatsData {
  const today = dayKey(now);
  const days = trimDays({ ...data.days, [today]: (data.days[today] ?? 0) + seconds });

  const next = { ...data, totalSeconds: data.totalSeconds + seconds, days };
  if (!song) return next;

  const old = data.songs[song.id];
  const songs = { ...data.songs, [song.id]: { ...song, seconds: (old?.seconds ?? 0) + seconds, plays: (old?.plays ?? 0) + plays } };

  const name = song.artist.replace(/\s+-\s+Topic$/i, '').trim();
  const key = name.toLowerCase();
  let artists = data.artists;
  // Files on the phone often name no artist; that is not an artist to rank.
  if (key && key !== 'unknown artist') {
    const artist = data.artists[key];
    artists = trim({ ...artists, [key]: { name, seconds: (artist?.seconds ?? 0) + seconds, plays: (artist?.plays ?? 0) + plays } }, key);
  }

  return { ...next, songs: trim(songs, song.id), artists, since: data.since ?? today };
}

type Count = (a: number, b: number) => number;

/** Two sets of statistics made into one, number by number. Words come from `b` where it has them. */
function combine(a: StatsData, b: StatsData, count: Count): StatsData {
  const entries = <T extends { seconds: number; plays: number }>(x: Record<string, T>, y: Record<string, T>) => {
    const result: Record<string, T> = {};
    for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
      const seconds = count(x[key]?.seconds ?? 0, y[key]?.seconds ?? 0);
      const plays = count(x[key]?.plays ?? 0, y[key]?.plays ?? 0);
      if (seconds > 0 || plays > 0) result[key] = { ...(y[key] ?? x[key]), seconds, plays };
    }
    return trim(result, '');
  };
  const days: Record<string, number> = {};
  for (const key of new Set([...Object.keys(a.days), ...Object.keys(b.days)])) {
    const seconds = count(a.days[key] ?? 0, b.days[key] ?? 0);
    if (seconds > 0) days[key] = seconds;
  }
  return {
    totalSeconds: count(a.totalSeconds, b.totalSeconds),
    days: trimDays(days),
    songs: entries(a.songs, b.songs),
    artists: entries(a.artists, b.artists),
    since: a.since && b.since ? (a.since < b.since ? a.since : b.since) : (a.since ?? b.since),
  };
}

/** Listening done in two places. */
export const addStats = (a: StatsData, b: StatsData) => combine(a, b, (x, y) => x + y);

/** For two sets that overlap by an unknown amount: never more than was really heard. */
export const mostStats = (a: StatsData, b: StatsData) => combine(a, b, Math.max);

/** What `all` has beyond `part`. Crumbs left by rounding are nothing. */
export const lessStats = (all: StatsData, part: StatsData) => combine(part, all, (x, y) => (y - x > 0.001 ? y - x : 0));

export const isNoStats = (data: StatsData) =>
  data.totalSeconds === 0 && !Object.keys(data.days).length && !Object.keys(data.songs).length && !Object.keys(data.artists).length;

export function top<T extends { seconds: number; plays: number }>(entries: Record<string, T>, by: 'seconds' | 'plays', count = 10) {
  const other = by === 'seconds' ? 'plays' : 'seconds';
  return Object.values(entries)
    .filter((entry) => entry[by] > 0)
    .sort((a, b) => b[by] - a[by] || b[other] - a[other])
    .slice(0, count);
}

/** "2h 5m", "12m" or "40s". */
export function formatListened(seconds: number) {
  const total = Math.floor(seconds);
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
