/**
 * recommendations.ts — the pure recommendation engine.
 *
 * No network, no React, no stores: just deterministic functions over Song data.
 * The async orchestration (fetching candidates, caching, autoplay) lives in
 * `src/store/recommendationStore.ts`; this module is the brain it calls.
 *
 * Because YouTube exposes no audio features, taste is modelled from three text
 * signals: artist affinity, title genre/mood keywords, and a hand-seeded
 * artist-similarity graph. See DESIGN notes in `data/artistGraph.ts` and
 * `data/keywordLexicon.ts`.
 */

import { normalizeArtist, similarArtists } from '@/data/artistGraph';
import { genreTokens } from '@/data/keywordLexicon';
import type { ScoredSong, Song, TasteProfile } from '@/types';

/* -------------------------------------------------------------------------- */
/* Signals -> taste profile                                                   */
/* -------------------------------------------------------------------------- */

export interface TasteSignals {
  /** Strongest positive signal. */
  likedSongs: Song[];
  /** Most-recent first (index 0 = latest). */
  recentlyPlayed: Song[];
  /** Current queue (weak positive). */
  queue: Song[];
  /** Artist names the user explicitly follows. */
  followedArtists: string[];
}

/** Source weights — tuned so explicit signals dominate passive ones. */
const W_LIKED = 3.0;
const W_FOLLOWED = 4.0;
const W_RECENT_BASE = 2.0;
const W_RECENT_DECAY = 0.85; // exponential recency decay over recentlyPlayed
const W_QUEUE = 1.0;

function bump(map: Map<string, number>, key: string, amount: number): void {
  if (!key) return;
  map.set(key, (map.get(key) ?? 0) + amount);
}

function normalize(map: Map<string, number>): Record<string, number> {
  let max = 0;
  for (const v of map.values()) max = Math.max(max, v);
  const out: Record<string, number> = {};
  if (max === 0) return out;
  for (const [k, v] of map) out[k] = v / max;
  return out;
}

/** Build a normalised taste profile from the user's signals. Pure. */
export function buildTasteProfile(signals: TasteSignals): TasteProfile {
  const artist = new Map<string, number>();
  const keyword = new Map<string, number>();
  // preserve original casing for display while keying on normalised form
  const artistDisplay = new Map<string, string>();

  const addSong = (s: Song, weight: number) => {
    const key = normalizeArtist(s.artist);
    bump(artist, key, weight);
    if (!artistDisplay.has(key)) artistDisplay.set(key, s.artist);
    for (const tok of genreTokens(s.title)) bump(keyword, tok, weight);
  };

  signals.likedSongs.forEach((s) => addSong(s, W_LIKED));
  signals.recentlyPlayed.forEach((s, i) =>
    addSong(s, W_RECENT_BASE * Math.pow(W_RECENT_DECAY, i)),
  );
  signals.queue.forEach((s) => addSong(s, W_QUEUE));
  signals.followedArtists.forEach((name) => {
    const key = normalizeArtist(name);
    bump(artist, key, W_FOLLOWED);
    if (!artistDisplay.has(key)) artistDisplay.set(key, name);
  });

  const artistAffinity = normalize(artist);
  const keywordWeights = normalize(keyword);

  const topArtists = [...artist.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => artistDisplay.get(k) ?? k)
    .slice(0, 8);

  const topKeywords = [...keyword.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k)
    .slice(0, 8);

  const excludeIds = [
    ...signals.recentlyPlayed,
    ...signals.queue,
    ...signals.likedSongs,
  ].map((s) => s.id);

  return { artistAffinity, keywordWeights, excludeIds, topArtists, topKeywords };
}

/* -------------------------------------------------------------------------- */
/* Seed -> search queries                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Generate up to 3 cheap YouTube search queries around a seed track + profile.
 * (search = 100 quota units each, so we cap hard.)
 *  1. artist radio / mix
 *  2. "songs like <title>" or top-keyword playlist
 *  3. one exploration query from the similarity graph
 */
export function generateSeedQueries(seed: Song, profile: TasteProfile): string[] {
  const queries: string[] = [];
  const primaryArtist = seed.artist.split(/,|&|feat|ft/i)[0].trim();

  queries.push(`${primaryArtist} radio mix`);

  const kw = profile.topKeywords.slice(0, 2).join(' ').trim();
  queries.push(kw ? `${kw} playlist` : `songs like ${seed.title}`);

  const neighbours = similarArtists(seed.artist);
  if (neighbours.length > 0) {
    // rotate by seed id length so repeated builds vary the neighbour
    const pick = neighbours[seed.id.length % neighbours.length];
    const genre = profile.topKeywords[0] ?? 'mix';
    queries.push(`${pick} ${genre}`);
  } else {
    queries.push(`${primaryArtist} type songs`);
  }

  // de-dupe identical queries
  return [...new Set(queries.map((q) => q.replace(/\s+/g, ' ').trim()))];
}

/* -------------------------------------------------------------------------- */
/* Scoring                                                                     */
/* -------------------------------------------------------------------------- */

const MIN_DURATION = 45; // drop shorts/teasers
const MAX_DURATION = 900; // drop full-album uploads / live streams (15 min)

function keywordOverlap(title: string, profile: TasteProfile): number {
  const tokens = genreTokens(title);
  if (tokens.length === 0) return 0;
  let sum = 0;
  for (const t of tokens) sum += profile.keywordWeights[t] ?? 0;
  const profileKeys = Object.keys(profile.keywordWeights).length || 1;
  return Math.min(1, sum / Math.min(profileKeys, 4));
}

function durationSanity(song: Song): number {
  const d = song.durationSeconds;
  if (d === null) return 0.6; // unresolved — neutral-positive, resolve later
  if (d >= 90 && d <= 360) return 1;
  if (d >= 60 && d <= 600) return 0.5;
  if (d >= MIN_DURATION && d <= MAX_DURATION) return 0.2;
  return 0;
}

function seedArtistBoost(song: Song, seedArtist: string): number {
  const a = normalizeArtist(song.artist);
  const seed = normalizeArtist(seedArtist);
  if (a === seed) return 1;
  if (similarArtists(seedArtist).some((n) => normalizeArtist(n) === a)) return 0.6;
  return 0;
}

/**
 * Score a single candidate. Weighted sum of artist affinity, keyword overlap,
 * seed-artist proximity, popularity, and duration sanity, minus a recency
 * penalty. `popularity` is a 0..1 signal derived from search-rank position
 * (YouTube returns results roughly by relevance/popularity). Range roughly 0..1.
 */
export function scoreCandidate(
  song: Song,
  profile: TasteProfile,
  seedArtist: string,
  popularity = 0,
): number {
  const affinity = profile.artistAffinity[normalizeArtist(song.artist)] ?? 0;
  const overlap = keywordOverlap(song.title, profile);
  const boost = seedArtistBoost(song, seedArtist);
  const duration = durationSanity(song);
  const recencyPenalty = profile.excludeIds.includes(song.id) ? 1 : 0;

  return (
    0.4 * affinity +
    0.25 * overlap +
    0.15 * boost +
    0.15 * popularity +
    0.1 * duration -
    0.2 * recencyPenalty
  );
}

/* -------------------------------------------------------------------------- */
/* Ranking + diversity                                                         */
/* -------------------------------------------------------------------------- */

export interface RankOptions {
  count: number;
  seedArtist: string;
  /** inject a discovery pick into every Nth slot (Smart-Shuffle cadence). */
  explorationEvery?: number;
  /** songId -> 0..1 popularity (search-rank proxy); absent ids score 0. */
  popularityById?: Record<string, number>;
}

/**
 * Rank candidates and apply diversity constraints:
 *  - never the same artist back-to-back
 *  - cap any single artist at ceil(count/4)
 *  - inject low-affinity "discovery" picks on an exploration cadence
 *
 * Returns up to `count` songs. Pure & deterministic (no Math.random).
 */
export function rankAndDiversify(
  candidates: Song[],
  profile: TasteProfile,
  opts: RankOptions,
): ScoredSong[] {
  const { count, seedArtist, explorationEvery = 3, popularityById } = opts;

  // de-dupe by id, drop hard-filtered durations and already-heard tracks
  const seen = new Set(profile.excludeIds);
  const pool: ScoredSong[] = [];
  for (const song of candidates) {
    if (seen.has(song.id)) continue;
    seen.add(song.id);
    const d = song.durationSeconds;
    if (d !== null && (d < MIN_DURATION || d > MAX_DURATION)) continue;
    const popularity = popularityById?.[song.id] ?? 0;
    pool.push({ song, score: scoreCandidate(song, profile, seedArtist, popularity), discovery: false });
  }

  pool.sort((a, b) => b.score - a.score);

  // discovery pool = novel artists not among the user's top artists
  const topSet = new Set(profile.topArtists.map(normalizeArtist));
  const discoveryPool = [...pool]
    .filter((c) => !topSet.has(normalizeArtist(c.song.artist)))
    .reverse(); // lowest-affinity first = most novel

  const out: ScoredSong[] = [];
  const perArtist = new Map<string, number>();
  const cap = Math.max(2, Math.ceil(count / 4));
  let lastArtist = '';

  const tryTake = (entry: ScoredSong, discovery: boolean): boolean => {
    const a = normalizeArtist(entry.song.artist);
    if (a === lastArtist) return false;
    if ((perArtist.get(a) ?? 0) >= cap) return false;
    out.push({ ...entry, discovery });
    perArtist.set(a, (perArtist.get(a) ?? 0) + 1);
    lastArtist = a;
    return true;
  };

  let pi = 0;
  let di = 0;
  while (out.length < count && (pi < pool.length || di < discoveryPool.length)) {
    const wantDiscovery =
      explorationEvery > 0 && (out.length + 1) % explorationEvery === 0 && di < discoveryPool.length;

    let placed = false;
    if (wantDiscovery) {
      // advance discovery cursor to a placeable pick
      while (di < discoveryPool.length && !placed) {
        const cand = discoveryPool[di++];
        if (out.some((o) => o.song.id === cand.song.id)) continue;
        placed = tryTake(cand, true);
      }
    }
    if (!placed) {
      // fall back to the best familiar candidate that satisfies diversity
      let advanced = false;
      while (pi < pool.length) {
        const cand = pool[pi++];
        advanced = true;
        if (out.some((o) => o.song.id === cand.song.id)) continue;
        if (tryTake(cand, false)) {
          placed = true;
          break;
        }
      }
      // if diversity blocked everything remaining, relax the back-to-back rule
      if (!placed && !advanced) {
        const remaining = pool.find((c) => !out.some((o) => o.song.id === c.song.id));
        if (!remaining) break;
        out.push({ ...remaining, discovery: false });
      }
    }
  }

  return out.slice(0, count);
}

/* -------------------------------------------------------------------------- */
/* Smart Shuffle interleave                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Interleave recommendations into a base track list (Spotify "Smart Shuffle":
 * ~1 recommendation every `every` tracks). Recommendations are de-duped against
 * the base list. Returns a new array.
 */
export function interleaveSmartShuffle(base: Song[], recs: Song[], every = 3): Song[] {
  if (recs.length === 0) return base;
  const baseIds = new Set(base.map((s) => s.id));
  const freshRecs = recs.filter((r) => !baseIds.has(r.id));
  const out: Song[] = [];
  let r = 0;
  for (let i = 0; i < base.length; i++) {
    out.push(base[i]);
    if ((i + 1) % every === 0 && r < freshRecs.length) {
      out.push(freshRecs[r++]);
    }
  }
  while (r < freshRecs.length) out.push(freshRecs[r++]);
  return out;
}
