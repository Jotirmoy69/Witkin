/**
 * Watches the native player and records what was actually heard. It looks every
 * second and on every player event, so time spent in the background is still
 * counted when JavaScript only wakes now and then.
 */

import TrackPlayer, { Event, type MediaItem } from '@rntp/player';

import { heardBetween, playThreshold, type PlayerSample, type SongInfo } from '@/lib/listeningStats';
import { useListeningStore } from '@/store/listeningStore';
import { usePlayerStore } from '@/store/playerStore';

/** One play of one song, until it counts. */
interface Play {
  info: SongInfo;
  heard: number;
  counted: boolean;
}

let prev: PlayerSample | null = null;
let play: Play | null = null;

function describe(item: MediaItem, id: string): SongInfo {
  const state = usePlayerStore.getState();
  const song = [state.currentSong(), ...state.queue, ...state.autoplayQueue, ...state.recentlyPlayed].find(
    (s) => s?.id === id,
  );
  return {
    id,
    source: song?.source,
    title: song?.title ?? String(item.title ?? ''),
    artist: song?.artist ?? String(item.artist ?? ''),
    thumbnail: song?.thumbnail ?? String(item.artworkUrl ?? ''),
    durationSeconds: song?.durationSeconds ?? item.duration ?? null,
    audioUrl: song?.audioUrl,
  };
}

function credit(to: Play, seconds: number, duration: number) {
  to.heard += seconds;
  const earned = !to.counted && to.heard >= playThreshold(duration);
  if (earned) to.counted = true;
  useListeningStore.getState().record(seconds, earned ? 1 : 0, to.info);
}

function sample() {
  // Recording before the saved statistics are read would be overwritten by them.
  if (!useListeningStore.persist.hasHydrated()) return;
  const item = TrackPlayer.getActiveMediaItem();
  const id = item?.mediaId;
  if (!item || !id) {
    prev = null;
    return;
  }
  const { position, duration } = TrackPlayer.getProgress();
  const next: PlayerSample = {
    at: Date.now(),
    id,
    position,
    duration,
    playing: TrackPlayer.isPlaying(),
    rate: usePlayerStore.getState().playbackRate,
  };
  const last = prev;
  prev = next;

  const heard = last ? heardBetween(last, next) : null;
  if (last && play && heard && heard.before > 0) credit(play, heard.before, last.duration);
  if (!play || play.info.id !== id || heard?.restarted) {
    play = { info: describe(item, id), heard: 0, counted: false };
  }
  if (heard && heard.after > 0) credit(play, heard.after, duration);
}

/** Start counting; returns the function that stops it. */
export function startListeningTracker() {
  const look = () => {
    try {
      sample();
    } catch (error) {
      console.warn('Could not record listening', error);
    }
  };
  const events = [Event.IsPlayingChanged, Event.MediaItemTransition, Event.PlaybackStateChanged].map((event) =>
    TrackPlayer.addEventListener(event, look),
  );
  const interval = setInterval(look, 1000);
  return () => {
    clearInterval(interval);
    events.forEach((subscription) => subscription.remove());
    prev = null;
  };
}
