/** The app's own player, as `DeviceLink` uses it. */

import TrackPlayer from '@rntp/player';

import type { DevicePlayer, Playback } from '@/lib/devices';
import { useDownloadStore } from '@/store/downloadStore';
import { useOutputStore } from '@/store/outputStore';
import { usePlayerStore } from '@/store/playerStore';
import type { Song } from '@/types';

/** With this device's own file for a song, when it has one. */
function ours(songs: Song[]): Song[] {
  const known = new Map(usePlayerStore.getState().queue.map((s) => [s.id, s]));
  return songs.map((song) => useDownloadStore.getState().getLocalSong(known.get(song.id) ?? song));
}

/** A long queue is sent in part: what came after that part here still comes after it. */
function withRest(sent: Song[]): Song[] {
  const { queue } = usePlayerStore.getState();
  const last = queue.findIndex((s) => s.id === sent[sent.length - 1]?.id);
  if (last < 0) return sent;
  const have = new Set(sent.map((s) => s.id));
  return [...sent, ...queue.slice(last + 1).filter((s) => !have.has(s.id))];
}

const wants = () => {
  const { isPlaying, pendingPlay } = usePlayerStore.getState();
  return isPlaying || pendingPlay;
};

const options = ({ shuffle, repeat, queuedIds }: Playback) => ({ shuffle, repeat, queuedIds });

export const devicePlayer: DevicePlayer = {
  view: () => {
    const s = usePlayerStore.getState();
    const { elsewhere, volume } = useOutputStore.getState();
    const loading = s.pendingPlay || s.isBuffering;
    return {
      songId: s.currentSong()?.id ?? null,
      queue: s.queue,
      autoplay: s.autoplayQueue,
      queuedIds: s.queuedIds,
      playing: s.isPlaying || s.pendingPlay,
      loading,
      // The store is up to half a second behind the sound.
      position: elsewhere || loading || !s.isPlaying ? s.position : TrackPlayer.getProgress().position,
      shuffle: s.shuffle,
      repeat: s.repeat,
      volume: elsewhere ? volume : s.volume,
      seekToken: s.seekToken,
    };
  },

  mirror: (state) => {
    const currentIndex = state.queue.findIndex((s) => s.id === state.songId);
    const s = usePlayerStore.getState();
    const same = s.queue.map((q) => q.id).join() === state.queue.map((q) => q.id).join();
    useOutputStore.setState({ volume: state.volume });
    usePlayerStore.setState({
      ...options(state),
      // The same list again would redraw every row.
      ...(same ? null : { queue: state.queue }),
      autoplayQueue: state.autoplay,
      currentIndex,
      isPlaying: state.playing && !state.loading,
      pendingPlay: state.playing && state.loading,
      isBuffering: state.loading,
      position: state.position,
      duration: state.queue[currentIndex]?.durationSeconds ?? 0,
    });
  },

  obey: (state, seek, sameLists) => {
    const before = usePlayerStore.getState();
    const queue = sameLists ? before.queue : withRest(ours(state.queue));
    const autoplayQueue = sameLists ? before.autoplayQueue : ours(state.autoplay);
    const index = queue.findIndex((s) => s.id === state.songId);
    if (index < 0) return before.clearQueue();
    if (before.currentSong()?.id !== state.songId) before.playQueue(queue, index);
    else {
      usePlayerStore.setState({ queue, currentIndex: index });
      if (seek) before.seekTo(state.position);
    }
    usePlayerStore.setState({ ...options(state), autoplayQueue, volume: state.volume });
    if (wants() !== state.playing) usePlayerStore.getState().togglePlay();
  },

  start: (state) => {
    const queue = ours(state.queue).filter((s) => s.source !== 'local' || s.localUri);
    const index = queue.findIndex((s) => s.id === state.songId);
    if (index >= 0) {
      const { playQueue } = usePlayerStore.getState();
      playQueue(queue, index);
      usePlayerStore.setState({
        ...options(state),
        autoplayQueue: ours(state.autoplay),
        position: state.position,
        resume: { id: queue[index].id, seconds: state.position },
      });
    }
    // Last: the engine starts as soon as the sound is ours.
    useOutputStore.setState({ elsewhere: null });
  },

  follow: (device) => {
    if (device) return useOutputStore.setState({ elsewhere: device });
    usePlayerStore.setState((s) => {
      const id = s.queue[s.currentIndex]?.id;
      return { isPlaying: false, pendingPlay: false, isBuffering: false, resume: id ? { id, seconds: s.position } : null };
    });
    useOutputStore.setState({ elsewhere: null });
  },
};
