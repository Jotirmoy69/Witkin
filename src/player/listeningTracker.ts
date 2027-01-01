/**
 * Watches the native player and records what was actually heard. It looks every
 * second of playing and on every player event, so time spent in the background is still
 * counted when JavaScript only wakes now and then.
 */

import TrackPlayer, { Event, type MediaItem } from '@rntp/player';

import { heardBetween, playThreshold, type PlayerSample, type SongInfo } from '@/lib/listeningStats';
import { lastProgress } from '@/player/engine';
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

/** With `tick` nothing but the position can have changed, as the rest comes with an event. */
function sample(tick: boolean) {
  // Recording before the saved statistics are read would be overwritten by them.
  if (!useListeningStore.persist.hasHydrated()) return;
  if (tick && prev?.playing) {
    const known = lastProgress();
    const { position, duration, at } = known && known.at > prev.at ? known : { ...TrackPlayer.getProgress(), at: Date.now() };
    return count({ ...prev, at, position, duration, rate: usePlayerStore.getState().playbackRate });
  }
  // Each question to the player waits for the screen's thread, so a paused one is left alone.
  if (tick && !usePlayerStore.getState().isPlaying) {
    // The pause itself is not time in which anything can have been heard.
    if (prev) prev = { ...prev, at: Date.now() };
    return;
  }
  const item = TrackPlayer.getActiveMediaItem();
  const id = item?.mediaId;
  if (!item || !id) {
    prev = null;
    return;
  }
  const { position, duration } = TrackPlayer.getProgress();
  count(
    {
      at: Date.now(),
      id,
      position,
      duration,
      playing: TrackPlayer.isPlaying(),
      rate: usePlayerStore.getState().playbackRate,
    },
    item,
  );
}

/** Adds what was heard since the last look. */
function count(next: PlayerSample, item?: MediaItem) {
  const { id, duration } = next;
  const last = prev;
  prev = next;

  const heard = last ? heardBetween(last, next) : null;
  if (last && play && heard && heard.before > 0) credit(play, heard.before, last.duration);
  if (!play || play.info.id !== id || heard?.restarted) {
    play = { info: item ? describe(item, id) : play!.info, heard: 0, counted: false };
  }
  if (heard && heard.after > 0) credit(play, heard.after, duration);
}

/** Start counting; returns the function that stops it. */
export function startListeningTracker() {
  const look = (tick = false) => {
    try {
      sample(tick);
    } catch (error) {
      console.warn('Could not record listening', error);
    }
  };
  const events = [Event.IsPlayingChanged, Event.MediaItemTransition, Event.PlaybackStateChanged].map((event) =>
    TrackPlayer.addEventListener(event, () => look()),
  );
  const interval = setInterval(() => look(true), 1000);
  return () => {
    clearInterval(interval);
    events.forEach((subscription) => subscription.remove());
    prev = null;
  };
}
