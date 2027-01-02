/**
 * useAutoplay — the bridge that keeps the queue alive (Spotify "Autoplay").
 *
 * Mounted ONCE in (tabs)/_layout alongside PlayerHost. It watches the queue
 * position; when fewer than 3 tracks remain (userQueue + autoplayQueue) and
 * autoplay is enabled, it asks the recommendation store to append a Song-Radio
 * batch into the autoplayQueue around the current track. The store handles debounce, in-flight de-dup, caching, and
 * the queueEpoch staleness guard — this hook just supplies the trigger.
 *
 * It deliberately watches currentIndex/queue.length (not position) so it never
 * fires on the 1s polling tick, and reacts uniformly to manual next, track-end,
 * and queue edits.
 */

import { useEffect } from 'react';

import { useOutputStore } from '@/store/outputStore';
import { usePlayerStore } from '@/store/playerStore';
import { useRecommendationStore } from '@/store/recommendationStore';
import { appSettled } from '@/store/settled';
import { useStudioStore } from '@/store/studioStore';

/** Refill when fewer than this many tracks remain to play (req 2: "less than 3"). */
const MIN_REMAINING = 3;

export function useAutoplay(): void {
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const queueLength = usePlayerStore((s) => s.queue.length);
  // A song played from search leaves every length as it was, but it is a new queue.
  const queueEpoch = usePlayerStore((s) => s.queueEpoch);
  const repeat = usePlayerStore((s) => s.repeat);
  const on = useStudioStore((s) => s.settings.autoplay);
  const autoplayQueueLength = usePlayerStore((s) => s.autoplayQueue.length);
  // The device that plays looks after its own queue.
  const elsewhere = useOutputStore((s) => s.elsewhere !== null);
  const ensureAutoplay = useRecommendationStore((s) => s.ensureAutoplay);

  useEffect(() => {
    if (!on || elsewhere || currentIndex < 0 || queueLength === 0) return;
    // Remaining = upcoming userQueue tracks + everything in the autoplay reserve.
    const remaining = queueLength - 1 - currentIndex + autoplayQueueLength;
    if (remaining >= MIN_REMAINING) return;
    let current = true;
    const refill = () => {
      const seed = usePlayerStore.getState().currentSong();
      if (current && seed) ensureAutoplay(seed);
    };
    // The queue left from last time can wait; one started now cannot.
    if (usePlayerStore.getState().queueEpoch > 0) refill();
    else void appSettled().then(refill);
    return () => {
      current = false;
    };
  }, [currentIndex, queueLength, autoplayQueueLength, queueEpoch, repeat, on, elsewhere, ensureAutoplay]);
}
