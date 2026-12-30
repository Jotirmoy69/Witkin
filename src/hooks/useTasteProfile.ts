/**
 * useTasteProfile — memoised taste profile for UI that wants to display the
 * user's top artists / keywords (e.g. shelf headers). Recomputes only when the
 * underlying signals change, never on the 1s position tick.
 */

import { useMemo } from 'react';

import { buildTasteProfile } from '@/lib/recommendations';
import { usePlayerStore } from '@/store/playerStore';
import { useLikesStore } from '@/store/likesStore';
import type { TasteProfile } from '@/types';

export function useTasteProfile(): TasteProfile {
  const recentlyPlayed = usePlayerStore((s) => s.recentlyPlayed);
  const followedArtists = useLikesStore((s) => s.artists);

  return useMemo(() => {
    return buildTasteProfile({
      recentlyPlayed,
      queue: [],
      followedArtists: followedArtists.map((a) => a.name),
    });
  }, [recentlyPlayed, followedArtists]);
}
