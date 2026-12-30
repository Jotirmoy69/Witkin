/**
 * Lyrics from free sources with no key: LRCLIB (plain and time-synced), and
 * JioSaavn's plain text for its own songs. No React Native imports, so
 * scripts can run it under Node.
 */
import type { Song } from '@/types';

export interface LyricLine {
  /** Seconds from the start of the song. */
  time: number;
  /** Empty for an instrumental break. */
  text: string;
}

export interface Lyrics {
  /** Present when the words are timed to this recording. */
  lines?: LyricLine[];
  plain?: string;
  instrumental?: boolean;
  from: 'LRCLIB' | 'JioSaavn';
}

export interface LyricsResult {
  lyrics: Lyrics | null;
  /** False when a source could not be asked, so a better answer may exist. */
  complete: boolean;
}

/** The service answered, but not usefully. A failed connection throws fetch's own error. */
export class LyricsServiceError extends Error {}

type Query = Pick<Song, 'id' | 'source' | 'title' | 'artist' | 'durationSeconds'>;

interface Candidate {
  trackName: string;
  artistName: string;
  duration: number | null;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
}

/** How far a recording's length may differ and still share timings. */
const SAME_LENGTH = 3;
const TIMEOUT = 10_000;

const NOISE =
  /\b(official|video|audio|lyrics?|lyrical|visuali[sz]er|hd|hq|4k|8k|mv|m\/v|full\s+(song|video|album)|music|remaster(ed)?|teaser|trailer|premiere|with\s+lyrics|color\s+coded)\b/i;

const ENTITIES: Record<string, string> = { quot: '"', amp: '&', lt: '<', gt: '>', '#39': "'", '#039': "'", nbsp: ' ' };
const decode = (text: string) => text.replace(/&(quot|amp|lt|gt|#0?39|nbsp);/g, (_, e) => ENTITIES[e]);

/** Strips what video uploaders add around a song's name. */
export function cleanTitle(raw: string): string {
  const title = decode(raw)
    // Brackets that hold noise, a film name or guest artists. "(Reprise)" stays.
    .replace(/[([{【][^)\]}】]*[)\]}】]/g, (group) =>
      NOISE.test(group) || /^.\s*(feat\.?|ft\.?|featuring|from|prod\.?)\b/i.test(group) ? ' ' : group,
    )
    .split(/\s*(?:\||｜|\/\/)\s*/)
    .filter(Boolean)[0] ?? '';
  return (
    title
      .replace(/\s+(?:feat\.?|ft\.|featuring)\s+.*?(?=\s+[-–—]\s+|$)/i, '')
      // "Song - Official Video", "Song - Remastered 2011", 'Song - From "Film"'
      .replace(/\s+[-–—:]\s+(?:(?:official|full|lyrical|lyrics?|audio|video|remaster(?:ed)?|from)\b|\d{4}\s+remaster).*$/i, '')
      .replace(/\s+(?:official\s+)?(?:music\s+video|lyric(?:al)?\s+video|full\s+(?:video\s+)?song|official\s+(?:video|audio))\s*$/i, '')
      .replace(/^["'“”]+|["'“”]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim() || raw.trim()
  );
}

/** The first credited artist, without channel suffixes. */
export function cleanArtist(raw: string): string {
  const name = decode(raw)
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/VEVO$/i, '')
    .replace(/\s+(official(\s+(channel|music))?|music)$/i, '')
    .split(/\s*(?:,|&|;|\s(?:feat\.?|ft\.?|x|and)\s)\s*/i)[0]
    .trim();
  return /^youtube$/i.test(name) ? '' : name;
}

/** Comparable form: no accents, case or punctuation. Works for any script. */
const norm = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s!-/:-@[-`{-~\u2000-\u206f\u0964\u0965]+/g, ' ')
    .trim();
const squash = (text: string) => norm(text).replace(/ /g, '');

/** Title and artist pairs worth searching for, best guess first. */
export function guesses(song: Pick<Query, 'title' | 'artist'>): { title: string; artist: string }[] {
  const title = cleanTitle(song.title);
  const artist = cleanArtist(song.artist);
  const parts = title.split(/\s+[-–—]\s+/);
  if (parts.length < 2) return [{ title, artist }];

  // "Artist - Song", as most videos are named; sometimes the other way round.
  const [left, ...others] = parts;
  const right = others.join(' - ');
  const is = (part: string) => {
    const a = squash(part);
    const b = squash(artist);
    return !!a && !!b && (a.includes(b) || b.includes(a));
  };
  if (is(left)) return [{ title: right, artist: cleanArtist(left) }];
  if (is(right)) return [{ title: left, artist: cleanArtist(right) }];
  return [
    { title: right, artist: cleanArtist(left) },
    { title: left, artist: cleanArtist(right) },
  ];
}

export function parseSynced(lrc: string): LyricLine[] {
  // A positive offset shows the words earlier.
  const offset = Number(/\[offset:\s*([+-]?\d+)\]/i.exec(lrc)?.[1] ?? 0) / 1000;
  const lines: LyricLine[] = [];
  for (const row of lrc.split('\n')) {
    const stamps = /^\s*((?:\[\d+:\d+(?:[.:]\d+)?\]\s*)+)(.*)$/.exec(row);
    if (!stamps) continue;
    // Word-level tags are not shown.
    const text = stamps[2].replace(/<\d+:\d+(?:\.\d+)?>/g, '').replace(/\s+/g, ' ').trim();
    for (const [, m, s] of stamps[1].matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)) {
      lines.push({ time: Math.max(0, Number(m) * 60 + Number(s.replace(':', '.')) - offset), text });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

/** Index of the line being sung at `position`, or -1 before the first. */
export function lineAt(lines: LyricLine[], position: number): number {
  let low = 0;
  let high = lines.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (lines[mid].time <= position) low = mid + 1;
    else high = mid;
  }
  return low - 1;
}

/** The best candidate that is really this song, or null. */
function pick(candidates: Candidate[], song: Query, title: string): Lyrics | null {
  const wanted = squash(title);
  const credits = squash(`${song.artist} ${song.title}`);
  const ownArtist = squash(cleanArtist(song.artist));
  const length = song.durationSeconds || 0;

  let best: Lyrics | null = null;
  let bestScore = -1;
  for (const c of candidates) {
    if (!c.instrumental && !c.plainLyrics && !c.syncedLyrics) continue;
    const found = squash(guesses({ title: c.trackName ?? '', artist: c.artistName ?? '' })[0].title);
    const exact = found === wanted;
    if (!found || !(exact || found.includes(wanted) || wanted.includes(found))) continue;

    const artist = (c.artistName ?? '').split(/,|&|;|\/|\bfeat\.?\b|\bft\.?\b/i).some((name) => {
      const n = squash(name);
      return n.length > 1 && (credits.includes(n) || (!!ownArtist && n.includes(ownArtist)));
    });
    const diff = length && c.duration ? Math.abs(c.duration - length) : null;
    const close = diff !== null && diff <= SAME_LENGTH;
    if (exact ? !(artist || close) : !(artist && (close || diff === null))) continue;

    const lines = c.syncedLyrics && (diff === null || close) ? parseSynced(c.syncedLyrics) : [];
    const plain = c.plainLyrics?.trim() || (c.syncedLyrics ? parseSynced(c.syncedLyrics).map((l) => l.text).join('\n').trim() : '');
    const score =
      (artist ? 12 : 0) + (lines.length ? 10 : 0) + (exact ? 3 : 0) + (diff === null ? 0 : Math.max(0, 3 - diff / 2));
    if (score > bestScore) {
      bestScore = score;
      best = {
        lines: lines.length ? lines : undefined,
        plain: plain || undefined,
        instrumental: c.instrumental || undefined,
        from: 'LRCLIB',
      };
    }
  }
  return best;
}

async function getJson(url: string, retries = 1): Promise<any> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT);
  try {
    const res = await fetch(url, { signal: abort.signal });
    // LRCLIB refuses bursts for a moment.
    if (res.status === 429 && retries > 0) {
      const wait = Math.min(5, Number(res.headers.get('retry-after')) || 2);
      await new Promise((done) => setTimeout(done, wait * 1000));
      return getJson(url, retries - 1);
    }
    if (!res.ok) throw new LyricsServiceError(`Lyrics request returned ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const params = (entries: Record<string, string>) =>
  Object.entries(entries)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');

async function fromLrclib(song: Query): Promise<Lyrics | null> {
  const tries = guesses(song);
  const searches = [
    ...tries.map((g) => ({ title: g.title, query: g.artist ? { track_name: g.title, artist_name: g.artist } : { track_name: g.title } })),
    { title: tries[0].title, query: { q: `${tries[0].title} ${tries[0].artist}`.trim() } },
    // Channel names are often not the artist; the length then has to agree.
    { title: tries[0].title, query: { track_name: tries[0].title } },
  ];

  let fallback: Lyrics | null = null;
  const asked = new Set<string>();
  for (const { title, query } of searches) {
    const url = `https://lrclib.net/api/search?${params(query as Record<string, string>)}`;
    if (asked.has(url)) continue;
    asked.add(url);
    const found = await getJson(url);
    const match = pick(Array.isArray(found) ? found : [], song, title);
    if (match?.lines || match?.instrumental) return match;
    fallback ??= match;
  }
  return fallback;
}

async function fromJioSaavn(id: string): Promise<Lyrics | null> {
  const data = await getJson(
    `https://www.jiosaavn.com/api.php?_format=json&_marker=0&api_version=4&ctx=web6dot0&__call=lyrics.getLyrics&lyrics_id=${encodeURIComponent(id)}`,
  );
  const plain = decode(String(data?.lyrics ?? ''))
    .replace(/<br\s*\/?>/gi, '\n')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
  return plain ? { plain, from: 'JioSaavn' } : null;
}

export async function fetchLyrics(song: Query): Promise<LyricsResult> {
  let found: Lyrics | null = null;
  let failure: unknown;
  try {
    found = await fromLrclib(song);
  } catch (error) {
    failure = error;
  }
  // The song's own words beat an untimed match from elsewhere.
  if (song.source === 'jiosaavn' && !found?.lines && !found?.instrumental) {
    try {
      found = (await fromJioSaavn(song.id)) ?? found;
    } catch (error) {
      failure ??= error;
    }
  }
  if (!found && failure) throw failure;
  return { lyrics: found, complete: !failure };
}
