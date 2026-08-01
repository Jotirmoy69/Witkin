/**
 * useTasteProfile — memoised taste profile for UI that wants to display the
 * user's top artists / keywords (e.g. shelf headers). Recomputes only when the
 * underlying signals change, never on the 1s position tick.
 */

import { useMemo } from 'react';

import { buildTasteProfile } from '@/lib/recommendations';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import type { TasteProfile } from '@/types';

export function useTasteProfile(): TasteProfile {
  const recentlyPlayed = usePlayerStore((s) => s.recentlyPlayed);
  const followedArtists = useStudioStore((s) => s.followedArtists);
  const artists = useStudioStore((s) => s.artists);

  return useMemo(() => {
    const followedNames = followedArtists
      .map((id) => artists.find((a) => a.id === id)?.name)
      .filter((n): n is string => Boolean(n));
    return buildTasteProfile({
      recentlyPlayed,
      queue: [],
      followedArtists: followedNames,
    });
  }, [recentlyPlayed, followedArtists, artists]);
}
