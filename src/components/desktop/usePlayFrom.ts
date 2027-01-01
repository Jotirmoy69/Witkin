/**
 * Play buttons on lists. Remembers which list the music came from, so its button
 * turns into Pause and its name lights up.
 */

import { useCallback, useState } from 'react';

import { useSongActions } from '@/hooks/useSongActions';
import { usePlayerStore } from '@/store/playerStore';
import { useShellStore } from '@/store/shellStore';
import { toast } from '@/store/toastStore';
import type { Song } from '@/types';

export function usePlayFrom(key: string, songs: () => Song[] | Promise<Song[]>) {
  const { play } = useSongActions();
  const epoch = useShellStore((s) => (s.from?.key === key ? s.from.epoch : null));
  const active = usePlayerStore((s) => epoch !== null && s.queueEpoch === epoch);
  const playing = usePlayerStore((s) => s.isPlaying || s.pendingPlay) && active;
  const [loading, setLoading] = useState(false);

  const toggle = useCallback(async () => {
    if (active) return usePlayerStore.getState().togglePlay();
    setLoading(true);
    try {
      const list = await songs();
      if (list.length === 0) return toast.info('There are no songs here yet.');
      play(list[0], list);
      useShellStore.setState({ from: { key, epoch: usePlayerStore.getState().queueEpoch } });
    } catch {
      toast.error('Could not load this list. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [active, songs, play, key]);

  return { active, playing, loading, toggle };
}
