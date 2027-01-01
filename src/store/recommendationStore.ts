/**
 * recommendationStore — async orchestration around the pure engine in
 * `src/lib/recommendations.ts`.
 *
 * Responsibilities:
 *  - Build a taste profile by reading the other stores (library/player/studio).
 *  - Generate + fetch candidate songs from YouTube (quota-aware: ≤3 searches per
 *    build, 30-min cache, in-flight de-dup, abortable).
 *  - "Song Radio": build a queue-worth of recommendations around a seed track.
 *  - Autoplay: append recommendations when the queue tail runs low — guarded by
 *    queueEpoch so a stale fetch never lands in a swapped-out queue.
 *  - "Made For You" shelves for Home, clustered by the user's top artists.
 */

import { create } from 'zustand';

import { searchVideos, toSong } from '@/api/youtube';
import { sources } from '@/sources';
import { getRadio } from '@/sources/youtubeDiscover';
import {
  buildTasteProfile,
  generateSeedQueries,
  rankAndDiversify,
  type TasteSignals,
} from '@/lib/recommendations';
import { usePlayerStore } from '@/store/playerStore';
import { useLikesStore } from '@/store/likesStore';
import { useStudioStore } from '@/store/studioStore';
import type { Shelf, Song, TasteProfile } from '@/types';

const CACHE_TTL = 30 * 60 * 1000; // 30 min
const AUTOPLAY_DEBOUNCE = 1500; // ms
const RADIO_COUNT = 25;
const AUTOPLAY_COUNT = 10;

interface CacheEntry {
  songs: Song[];
  ts: number;
}

interface RecommendationState {
  shelves: Shelf[];
  shelvesLoading: boolean;
  /** seeds currently being fetched — prevents parallel duplicate searches. */
  inFlight: Set<string>;
  cache: Map<string, CacheEntry>;

  /** Build a "radio" queue of recommendations around a seed song. */
  songRadio: (seed: Song, count?: number) => Promise<Song[]>;
  /** If the queue tail is running low and autoplay is on, append recs to autoplayQueue. */
  ensureAutoplay: (seed: Song) => void;
  /** Build the Home "Made For You" shelves (cached). */
  buildShelves: () => Promise<void>;
  /** Get recommendations to interleave into a playlist (Smart Shuffle). */
  smartShuffleRecs: (base: Song[], count?: number) => Promise<Song[]>;
}

/* -------------------------------------------------------------------------- */
/* Signal gathering                                                            */
/* -------------------------------------------------------------------------- */

function gatherSignals(): TasteSignals {
  const player = usePlayerStore.getState();

  return {
    recentlyPlayed: player.recentlyPlayed,
    queue: player.queue,
    followedArtists: useLikesStore.getState().artists.map((a) => a.name),
  };
}

function currentProfile(): TasteProfile {
  return buildTasteProfile(gatherSignals());
}

/** The same song has a different id on each upload, so titles are compared too. */
const plainTitle = (song: Song) => song.title.split(/ \(| \[| - | \|/)[0].trim().toLowerCase();

/**
 * YouTube Music's radio for the seed, in its order, without what was just heard.
 * Empty when it has none, and the text searches below stand in.
 */
async function radioOf(seed: Song, count: number): Promise<Song[]> {
  try {
    // A JioSaavn song is looked up on YouTube first.
    const videoId =
      seed.source === 'jiosaavn' ? (await sources.youtube.search(`${seed.title} ${seed.artist}`))[0]?.id : seed.id;
    if (!videoId) return [];
    const heard = [seed, ...usePlayerStore.getState().recentlyPlayed];
    const ids = new Set([videoId, ...heard.map((s) => s.id)]);
    const titles = new Set(heard.map(plainTitle));
    return (await getRadio(videoId))
      .map(toSong)
      .filter((song) => {
        const length = song.durationSeconds;
        if (length !== null && (length < 60 || length > 600)) return false;
        if (ids.has(song.id) || titles.has(plainTitle(song))) return false;
        ids.add(song.id);
        titles.add(plainTitle(song));
        return true;
      })
      .slice(0, count);
  } catch {
    return [];
  }
}

/* -------------------------------------------------------------------------- */
/* Debounce (module-scoped, store-agnostic)                                    */
/* -------------------------------------------------------------------------- */

let autoplayTimer: ReturnType<typeof setTimeout> | null = null;
let lastAutoplaySeed = '';

export const useRecommendationStore = create<RecommendationState>((set, get) => ({
  shelves: [],
  shelvesLoading: false,
  inFlight: new Set(),
  cache: new Map(),

  songRadio: async (seed, count = RADIO_COUNT) => {
    const cacheKey = `radio:${seed.id}`;
    const cached = get().cache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL) return cached.songs;
    if (get().inFlight.has(cacheKey)) return [];

    get().inFlight.add(cacheKey);
    try {
      const radio = await radioOf(seed, count);
      if (radio.length > 0) {
        get().cache.set(cacheKey, { songs: radio, ts: Date.now() });
        return radio;
      }

      const profile = currentProfile();
      const queries = generateSeedQueries(seed, profile);

      // Run the (≤3) searches in parallel; tolerate individual failures.
      const batches = await Promise.all(
        queries.map((q) =>
          searchVideos(q).catch(() => [] as Song[]),
        ),
      );

      // Popularity proxy: a candidate's position within its result batch.
      // YouTube returns roughly by relevance/popularity, so earlier = higher.
      // Keep the best (max) rank across batches a song appears in.
      const popularityById: Record<string, number> = {};
      for (const batch of batches) {
        const n = batch.length || 1;
        batch.forEach((song, i) => {
          const p = 1 - i / n;
          if (p > (popularityById[song.id] ?? 0)) popularityById[song.id] = p;
        });
      }

      const candidates = ([] as Song[]).concat(...batches);

      const ranked = rankAndDiversify(candidates, profile, {
        count,
        seedArtist: seed.artist,
        popularityById,
      }).map((r) => r.song);

      get().cache.set(cacheKey, { songs: ranked, ts: Date.now() });
      return ranked;
    } finally {
      get().inFlight.delete(cacheKey);
    }
  },

  ensureAutoplay: (seed) => {
    const { settings } = useStudioStore.getState();
    const player = usePlayerStore.getState();
    if (!settings.autoplay) return;
    // Playing the phone's own files stays offline and on those files.
    if (seed.source === 'local') return;
    if (player.repeat === 'all') return; // looping queue never starves
    // Once per song of a queue: playing the same song afresh needs its radio again.
    const key = `${player.queueEpoch}:${seed.id}`;
    if (key === lastAutoplaySeed) return;

    if (autoplayTimer) clearTimeout(autoplayTimer);
    autoplayTimer = setTimeout(async () => {
      lastAutoplaySeed = key;
      const epoch = usePlayerStore.getState().queueEpoch;
      const recs = await get().songRadio(seed, AUTOPLAY_COUNT);
      // Drop the result if the queue was replaced while we were fetching.
      if (usePlayerStore.getState().queueEpoch !== epoch) return;
      if (recs.length > 0) usePlayerStore.getState().appendToAutoplayQueue(recs);
    }, AUTOPLAY_DEBOUNCE);
  },

  smartShuffleRecs: async (base, count = Math.min(15, Math.max(3, Math.floor(base.length / 3)))) => {
    // Songs by a few of the playlist's artists, picked at random so each run differs.
    const artists = [...new Set(base.filter((s) => s.source !== 'local').map((s) => s.artist.split(/,|&/)[0].trim()).filter(Boolean))]
      .map((name) => ({ name, order: Math.random() }))
      .sort((a, b) => a.order - b.order)
      .slice(0, 3);
    // A search for a name also returns other people's songs; keep only the artist's own.
    const batches = await Promise.all(
      artists.map(async ({ name }) => {
        const found = await searchVideos(name).catch(() => [] as Song[]);
        return found.filter((s) => s.artist.toLowerCase().includes(name.toLowerCase()));
      }),
    );

    // The same song has a different id on each source, so compare titles too.
    const title = (s: Song) => s.title.split(/ \(| - /)[0].trim().toLowerCase();
    const seenIds = new Set(base.map((s) => s.id));
    const seenTitles = new Set(base.map(title));
    const picks: Song[] = [];
    for (let i = 0; picks.length < count && batches.some((batch) => i < batch.length); i++) {
      for (const batch of batches) {
        const song = batch[i];
        if (!song || picks.length >= count) continue;
        const length = song.durationSeconds;
        if (length !== null && (length < 60 || length > 600)) continue;
        if (/karaoke|instrumental/i.test(`${song.title} ${song.artist}`)) continue;
        if (seenIds.has(song.id) || seenTitles.has(title(song))) continue;
        seenIds.add(song.id);
        seenTitles.add(title(song));
        picks.push(song);
      }
    }
    return picks;
  },

  buildShelves: async () => {
    if (get().shelvesLoading) return;
    set({ shelvesLoading: true });
    try {
      const profile = currentProfile();
      const seeds = pickShelfSeeds(profile);
      const shelves: Shelf[] = [];

      for (const seed of seeds) {
        const cacheKey = `shelf:${seed.kind}:${seed.value}`;
        const cached = get().cache.get(cacheKey);
        let songs: Song[];
        if (cached && Date.now() - cached.ts < CACHE_TTL) {
          songs = cached.songs;
        } else {
          const query =
            seed.kind === 'artist'
              ? `${seed.value} mix radio`
              : `${seed.value} ${profile.topKeywords[0] ?? 'songs'} playlist`;
          const found = await searchVideos(query).catch(() => [] as Song[]);
          songs = rankAndDiversify(found, profile, {
            count: 12,
            seedArtist: seed.kind === 'artist' ? seed.value : (profile.topArtists[0] ?? ''),
          }).map((r) => r.song);
          if (songs.length > 0) get().cache.set(cacheKey, { songs, ts: Date.now() });
        }
        if (songs.length >= 4) {
          shelves.push({
            id: cacheKey,
            title: seed.title,
            subtitle: seed.subtitle,
            seed: seed.value,
            songs,
          });
        }
      }
      set({ shelves });
    } finally {
      set({ shelvesLoading: false });
    }
  },
}));

interface ShelfSeed {
  kind: 'artist' | 'keyword';
  value: string;
  title: string;
  subtitle: string;
}

/** Choose up to 4 shelf seeds from the profile's top artists + keywords. */
function pickShelfSeeds(profile: TasteProfile): ShelfSeed[] {
  const seeds: ShelfSeed[] = [];
  const artists = profile.topArtists.slice(0, 3);
  artists.forEach((a, i) => {
    seeds.push({
      kind: 'artist',
      value: a,
      title: `Daily Mix ${i + 1}`,
      subtitle: `${a} and similar artists`,
    });
  });
  const kw = profile.topKeywords[0];
  if (kw) {
    seeds.push({
      kind: 'keyword',
      value: kw,
      title: 'Made For You',
      subtitle: `Because you like ${kw}`,
    });
  }
  return seeds;
}
