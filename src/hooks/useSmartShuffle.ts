/**
 * Smart Shuffle for a playlist: its songs in random order, with similar songs
 * mixed in. Switching it while the playlist plays changes only what comes next.
 */

import { interleaveSmartShuffle } from '@/lib/recommendations';
import { useDownloadStore } from '@/store/downloadStore';
import { usePlayerStore } from '@/store/playerStore';
import { useRecommendationStore } from '@/store/recommendationStore';
import { toast } from '@/store/toastStore';
import type { Song } from '@/types';

/** Only the newest search may change the queue. */
let request = 0;

function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const upcoming = () => {
  const { queue, currentIndex } = usePlayerStore.getState();
  return queue.slice(currentIndex + 1);
};

async function addSuggestions(songs: Song[]) {
  const id = ++request;
  const epoch = usePlayerStore.getState().queueEpoch;
  toast.info('Smart Shuffle is finding songs...');
  const found = await useRecommendationStore.getState().smartShuffleRecs(songs);
  const player = usePlayerStore.getState();
  // Dropped if something else was started, or Smart Shuffle was switched off.
  if (id !== request || player.queueEpoch !== epoch || !player.smartShuffle) return;
  if (found.length === 0) return toast.error('Smart Shuffle found no songs to add. Try again later.');
  // Marked, so switching Smart Shuffle off can take them out, even after a restart.
  player.setUpcoming(interleaveSmartShuffle(upcoming(), found.map((song) => ({ ...song, suggested: true }))));
  toast.info(`Smart Shuffle added ${found.length} ${found.length === 1 ? 'song' : 'songs'}.`);
}

export function useSmartShuffle(songs: Song[]) {
  const on = usePlayerStore((s) => s.smartShuffle);
  const getLocalSong = useDownloadStore((s) => s.getLocalSong);
  const local = (list: Song[]) => list.map((song) => getLocalSong(song));

  /** Play the playlist from `first`, or from a random song when shuffling. */
  const start = (first?: Song) => {
    if (songs.length === 0) return;
    const { smartShuffle, playQueue } = usePlayerStore.getState();
    if (!smartShuffle) return playQueue(local(songs), Math.max(0, songs.findIndex((s) => s.id === first?.id)));
    const rest = shuffled(songs.filter((s) => s.id !== first?.id));
    playQueue(local(first ? [first, ...rest] : rest), 0);
    void addSuggestions(songs);
  };

  const toggle = () => {
    const player = usePlayerStore.getState();
    player.toggleSmartShuffle();
    const current = player.currentSong();
    const playingThis = !!current && (!!current.suggested || songs.some((s) => s.id === current.id));

    if (!player.smartShuffle) {
      if (!playingThis) return toast.info('Smart Shuffle is on. Press Play to start.');
      const heard = new Set(player.queue.slice(0, player.currentIndex + 1).map((s) => s.id));
      const added = upcoming().filter((s) => !s.suggested && !songs.some((own) => own.id === s.id));
      player.setUpcoming([...added, ...local(shuffled(songs.filter((s) => !heard.has(s.id))))]);
      void addSuggestions(songs);
    } else {
      request++;
      if (!playingThis) return;
      // Back to the playlist's own order, after the current song.
      const at = songs.findIndex((s) => s.id === current.id);
      const queuedByHand = upcoming().filter((s) => !s.suggested && !songs.some((own) => own.id === s.id));
      const rest = at >= 0 ? songs.slice(at + 1) : upcoming().filter((s) => songs.some((own) => own.id === s.id));
      player.setUpcoming([...queuedByHand, ...local(rest)]);
    }
  };

  return { on, start, toggle };
}
