/**
 * The audio engine: mirrors the player store into the native player.
 *
 * It lives outside React so it keeps working when the app is minimised or swiped
 * away. The native queue always holds the current song plus the next few, so the
 * notification can show Next and songs change even while JavaScript is idle.
 */

import TrackPlayer, { Event, PlaybackState, PlayerCommand, RepeatMode, type MediaItem } from '@rntp/player';
import { PermissionsAndroid, Platform } from 'react-native';

import { resolvePlayableUri } from '@/lib/audioCache';
import { playsElsewhere, useOutputStore } from '@/store/outputStore';
import { planUpcoming, usePlayerStore } from '@/store/playerStore';
import { appSettled } from '@/store/settled';
import { startSleepTimer } from '@/store/sleepStore';
import { toast } from '@/store/toastStore';
import type { Song } from '@/types';

/** How many songs to have ready behind the current one. */
const AHEAD = 2;
/** While paused, only one in this many looks at the position is taken. */
const PAUSED_TICKS = 4;

type State = ReturnType<typeof usePlayerStore.getState>;

const store = () => usePlayerStore.getState();
const keyOf = (state: State) => `${state.currentSong()?.id ?? ''}:${state.playbackNonce}`;
const wantsPlay = (state: State) => state.isPlaying || state.pendingPlay;

let started = false;
/** Song and retry count the engine is showing or fetching. */
let loadedKey = '';
/** ID of the current song once its audio is in the native player. */
let loadedId: string | null = null;
let loading: Promise<void> = Promise.resolve();
let playing = false;
let volume = -1;
let rate = 0;
let repeat: RepeatMode | null = null;
let seekToken = 0;
let plannedFrom: unknown[] = [];
let filling: Promise<void> | null = null;
let fillAgain = false;
let failures = 0;
/** The first screen is done, or a song was asked for before that. */
let awake = false;
/** Something has been played since the app was opened. */
let wanted = false;
let ticks = 0;
/** Where the player was when last asked. Asking waits for the screen's thread, so it is shared. */
let progress: { at: number; position: number; duration: number } | null = null;

export const lastProgress = () => progress;

const toItem = (song: Song, url: string): MediaItem => ({
  mediaId: song.id,
  url,
  title: song.title,
  artist: song.artist,
  artworkUrl: song.thumbnail || undefined,
  duration: song.durationSeconds ?? undefined,
});

/** Start the engine once per JavaScript runtime. It is never torn down. */
export function startPlayerEngine() {
  if (started) return;
  started = true;

  TrackPlayer.setupPlayer({
    contentType: 'music',
    handleAudioBecomingNoisy: true,
    android: { wakeMode: 'network', taskRemovedBehavior: 'continue' },
  });
  TrackPlayer.setCommands({
    capabilities: [PlayerCommand.PlayPause, PlayerCommand.Next, PlayerCommand.Previous, PlayerCommand.Seek],
  });

  // Next and Previous follow the app's queue, shuffle and repeat rules.
  TrackPlayer.registerRemoteHandlers({
    next: () => {
      store().next();
      return loading;
    },
    previous: () => {
      store().setPosition(TrackPlayer.getProgress().position);
      store().previous();
      return loading;
    },
  });

  TrackPlayer.addEventListener(Event.IsPlayingChanged, () => onPlayingChanged());
  TrackPlayer.addEventListener(Event.MediaItemTransition, ({ item, reason }) => {
    if ((reason === 'auto' || reason === 'seek') && item?.mediaId) return onMoved(item.mediaId);
  });
  TrackPlayer.addEventListener(Event.PlaybackStateChanged, ({ state }) => {
    if (!loadedId) return;
    store().setBuffering(state === PlaybackState.Buffering);
    // Only reached when no next song was ready in the native queue.
    if (state === PlaybackState.Ended && TrackPlayer.getPlaybackState() === PlaybackState.Ended) {
      store().handleTrackEnd();
      return loading;
    }
  });
  TrackPlayer.addEventListener(Event.PlaybackError, ({ message }) => {
    if (!loadedId) return;
    console.warn('Playback failed', message);
    toast.error('This song could not be played.');
    store().next();
    return loading;
  });
  // After the listeners above, so that a timer's stop comes last.
  startSleepTimer();

  if (Platform.OS === 'android' && Platform.Version >= 33) {
    void PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  }

  const begin = () => {
    // The native player takes a moment to connect; it may already be playing.
    setTimeout(() => {
      adopt();
      usePlayerStore.subscribe(sync);
      useOutputStore.subscribe(sync);
      sync();
      // The last song is made ready for Play, which can mean fetching it.
      void appSettled().then(() => {
        awake = true;
        sync();
      });
      setInterval(pollProgress, 500);
    }, 300);
  };
  if (usePlayerStore.persist.hasHydrated()) begin();
  else usePlayerStore.persist.onFinishHydration(begin);
}

/** Keep a song that is already playing natively instead of restarting it. */
function adopt() {
  const state = store();
  const song = state.currentSong();
  if (!song || TrackPlayer.getActiveMediaItem()?.mediaId !== song.id) return;
  loadedKey = keyOf(state);
  loadedId = song.id;
  playing = TrackPlayer.isPlaying();
  usePlayerStore.setState({ isPlaying: playing });
}

/** Another device has the music: silence, and nothing loaded that could start. */
function rest() {
  if (!loadedKey) return;
  loadedKey = '';
  loadedId = null;
  playing = false;
  plannedFrom = [];
  TrackPlayer.pause();
  TrackPlayer.clear();
}

function sync() {
  if (playsElsewhere()) return rest();
  const state = store();
  wanted ||= wantsPlay(state);
  awake ||= wanted;
  if (!awake) return;
  const key = keyOf(state);
  if (key !== loadedKey) {
    loadedKey = key;
    loading = load(state.currentSong());
    return;
  }
  if (!loadedId) return;
  apply(state);
  // Nothing is fetched ahead of a song nobody has started.
  if (!wanted) return;

  const inputs = [loadedKey, state.queue, state.autoplayQueue, state.shuffle, state.repeat, state.queuedIds];
  if (inputs.some((value, i) => value !== plannedFrom[i])) {
    plannedFrom = inputs;
    void fill();
  }
}

async function load(song: Song | null) {
  const key = loadedKey;
  loadedId = null;
  playing = false;
  TrackPlayer.pause();
  if (!song) {
    TrackPlayer.clear();
    return;
  }
  store().setBuffering(true);
  try {
    const uri = await resolvePlayableUri(song);
    if (key !== loadedKey) return;
    TrackPlayer.setMediaItem(toItem(song, uri));
    loadedId = song.id;
    const resume = store().resume;
    if (resume) {
      if (resume.id === song.id) TrackPlayer.seekTo(resume.seconds);
      usePlayerStore.setState({ resume: null });
    }
    failures = 0;
    rate = 0;
    plannedFrom = [];
    store().setDuration(song.durationSeconds ?? 0);
    sync();
  } catch (error) {
    if (key !== loadedKey) return;
    console.warn('Audio fetch failed', error);
    toast.error(`Could not load "${song.title}".`);
    // Move on as long as this is not the whole queue failing.
    if (wantsPlay(store()) && ++failures <= 3) {
      store().next();
      if (keyOf(store()) !== key) return loading;
    }
    usePlayerStore.setState({ isPlaying: false, pendingPlay: false, isBuffering: false });
  }
}

/** Store → native player. */
function apply(state: State) {
  if (state.volume !== volume) {
    volume = state.volume;
    TrackPlayer.setVolume(volume / 100);
  }
  if (state.playbackRate !== rate) {
    rate = state.playbackRate;
    TrackPlayer.setPlaybackSpeed(rate);
  }
  const mode = state.repeat === 'one' ? RepeatMode.One : RepeatMode.Off;
  if (mode !== repeat) {
    repeat = mode;
    TrackPlayer.setRepeatMode(mode);
  }
  let seeked = false;
  if (state.seekToken !== seekToken) {
    seekToken = state.seekToken;
    TrackPlayer.seekTo(state.seekTarget);
    seeked = true;
  }
  const wants = wantsPlay(state);
  if (wants !== playing || (seeked && wants)) {
    playing = wants;
    if (wants) TrackPlayer.play();
    else TrackPlayer.pause();
  }
}

/** Playback started or stopped, possibly from the notification, headphones or a call. */
function onPlayingChanged() {
  if (!loadedId) return;
  const state = store();
  const now = TrackPlayer.isPlaying();
  if (now && state.pendingPlay) {
    toast.dismiss();
    state.confirmPlay();
  } else if (!state.pendingPlay && now !== state.isPlaying) {
    // A pause for buffering or between songs is not a user pause.
    if (!now && TrackPlayer.getPlaybackState() !== PlaybackState.Ready) return;
    playing = now;
    state.setIsPlaying(now);
  }
}

/** The native player moved to another song in its queue. */
function onMoved(songId: string) {
  const state = store();
  if (!loadedId || songId === state.currentSong()?.id) return;
  if (TrackPlayer.getActiveMediaItem()?.mediaId !== songId) return;
  loadedId = songId;
  loadedKey = `${songId}:${state.playbackNonce}`;
  plannedFrom = [];
  playing = TrackPlayer.isPlaying() || playing;
  state.arrive(songId, playing);
  return fill();
}

/** Keep the native queue equal to "current song + the next few". */
function fill(): Promise<void> {
  if (filling) {
    fillAgain = true;
    return filling;
  }
  filling = (async () => {
    do {
      fillAgain = false;
      await fillOnce();
    } while (fillAgain);
  })().finally(() => {
    filling = null;
  });
  return filling;
}

async function fillOnce() {
  const id = loadedId;
  if (!id) return;
  const plan = planUpcoming(store(), AHEAD);
  const planIds = plan.map((song) => song.id);
  if (planIds.join() !== store().upNextIds.join()) usePlayerStore.setState({ upNextIds: planIds });

  replaceUpcoming(id, [], planIds);
  const items: MediaItem[] = [];
  const readyIds: string[] = [];
  for (const song of plan) {
    try {
      items.push(toItem(song, await resolvePlayableUri(song)));
      readyIds.push(song.id);
    } catch (error) {
      // Leave it out, so Next still has a song to go to.
      console.warn(`Could not prepare "${song.title}"`, error);
    }
    if (loadedId !== id || fillAgain) return;
    replaceUpcoming(id, items, readyIds);
  }
  // Shuffle must follow what the native queue really holds.
  if (readyIds.length && readyIds.join() !== store().upNextIds.join()) {
    usePlayerStore.setState({ upNextIds: readyIds });
  }
}

/** Put \`items\` after the current song, keeping queued songs that already match the plan. */
function replaceUpcoming(id: string, items: MediaItem[], planIds: string[]) {
  const queue = TrackPlayer.getQueue();
  const active = TrackPlayer.getActiveMediaItemIndex();
  if (active === null || queue[active]?.mediaId !== id) return;
  if (active > 0) TrackPlayer.removeMediaItems(0, active);

  const after = queue.slice(active + 1).map((item) => item.mediaId ?? '');
  let keep = 0;
  while (keep < after.length && after[keep] === planIds[keep]) keep++;
  if (keep < after.length) TrackPlayer.removeMediaItems(1 + keep, 1 + after.length);
  if (items.length > keep) TrackPlayer.addMediaItems(items.slice(keep));
}

function pollProgress() {
  if (!loadedId) return;
  const state = store();
  // Paused, it only moves when the notification's bar is dragged.
  if (!playing && !state.pendingPlay && ++ticks % PAUSED_TICKS) return;
  const { position, duration } = TrackPlayer.getProgress();
  progress = { at: Date.now(), position, duration };
  if (Math.abs(position - state.position) >= 0.25) state.setPosition(position);
  if (duration > 0 && duration !== state.duration) state.setDuration(duration);
  if (state.pendingPlay && TrackPlayer.isPlaying()) onPlayingChanged();
}
