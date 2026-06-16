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

import { searchVideos } from '@/api/youtube';
import {
  buildTasteProfile,
  generateSeedQueries,
  rankAndDiversify,
  type TasteSignals,
} from '@/lib/recommendations';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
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
  const library = useLibraryStore.getState();
  const player = usePlayerStore.getState();
  const studio = useStudioStore.getState();

  // Map followed artist *ids* to display names via the studio catalog.
  const followedNames = studio.followedArtists
    .map((id) => studio.artists.find((a) => a.id === id)?.name)
    .filter((n): n is string => Boolean(n));

  return {
    likedSongs: library.likedSongs,
    recentlyPlayed: player.recentlyPlayed,
    queue: player.queue,
    followedArtists: followedNames,
  };
}

function currentProfile(): TasteProfile {
  return buildTasteProfile(gatherSignals());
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
    if (player.repeat === 'all') return; // looping queue never starves
    if (seed.id === lastAutoplaySeed) return;

    if (autoplayTimer) clearTimeout(autoplayTimer);
    autoplayTimer = setTimeout(async () => {
      lastAutoplaySeed = seed.id;
      const epoch = usePlayerStore.getState().queueEpoch;
      const recs = await get().songRadio(seed, AUTOPLAY_COUNT);
      // Drop the result if the queue was replaced while we were fetching.
      if (usePlayerStore.getState().queueEpoch !== epoch) return;
      if (recs.length > 0) usePlayerStore.getState().appendToAutoplayQueue(recs);
    }, AUTOPLAY_DEBOUNCE);
  },

  smartShuffleRecs: async (base, count = Math.max(4, Math.floor(base.length / 3))) => {
    const seed = base[0];
    if (!seed) return [];
    const profile = currentProfile();
    const queries = generateSeedQueries(seed, profile);
    const batches = await Promise.all(queries.map((q) => searchVideos(q).catch(() => [] as Song[])));
    const candidates = ([] as Song[]).concat(...batches);
    return rankAndDiversify(candidates, profile, {
      count,
      seedArtist: seed.artist,
      explorationEvery: 1, // all discovery for the injected picks
    }).map((r) => r.song);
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
