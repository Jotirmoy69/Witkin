/**
 * useAutoplay — the bridge that keeps the queue alive (Spotify "Autoplay").
 *
 * Mounted ONCE in (tabs)/_layout alongside PlayerHost. It watches the queue
 * position; when the current track is within 2 of the tail and autoContinue is
 * enabled, it asks the recommendation store to append a Song-Radio batch around
 * the current track. The store handles debounce, in-flight de-dup, caching, and
 * the queueEpoch staleness guard — this hook just supplies the trigger.
 *
 * It deliberately watches currentIndex/queue.length (not position) so it never
 * fires on the 1s polling tick, and reacts uniformly to manual next, track-end,
 * and queue edits.
 */

import { useEffect } from 'react';

import { usePlayerStore } from '@/store/playerStore';
import { useRecommendationStore } from '@/store/recommendationStore';

const TAIL_THRESHOLD = 2;

export function useAutoplay(): void {
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const queueLength = usePlayerStore((s) => s.queue.length);
  const ensureAutoplay = useRecommendationStore((s) => s.ensureAutoplay);

  useEffect(() => {
    if (currentIndex < 0 || queueLength === 0) return;
    const remaining = queueLength - 1 - currentIndex;
    if (remaining > TAIL_THRESHOLD) return;
    const seed = usePlayerStore.getState().currentSong();
    if (seed) ensureAutoplay(seed);
  }, [currentIndex, queueLength, ensureAutoplay]);
}
