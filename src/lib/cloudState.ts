/**
 * cloudState — what the app remembers besides playlists and likes, cut into
 * parts that are saved separately: a part is only written when it has changed,
 * and the parts that change often are the small ones.
 */

import { useEqualizerStore } from '@/store/equalizerStore';
import { DOWNLOADED_PLAYLIST_ID, useLibraryStore } from '@/store/libraryStore';
import { NO_STATS } from '@/lib/listeningStats';
import { NOT_SYNCED, useListeningStore } from '@/store/listeningStore';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import type { Song } from '@/types';

export type Part = 'playing' | 'queue' | 'history' | 'stats' | 'settings' | 'equalizer' | 'downloads';
export type Parts = Record<Part, any>;

/** Files on this phone mean nothing on another install. */
const portable = (songs: Song[] = []) =>
  songs.filter((song) => song.source !== 'local').map(({ localUri: _file, ...song }) => song);

export function downloadedSongs(): Song[] {
  return portable(useLibraryStore.getState().playlists.find((p) => p.id === DOWNLOADED_PLAYLIST_ID)?.songs);
}

/** Parts as last made. Long ones are copied only when what they are made from has been replaced. */
const made = new Map<Part, { from: unknown[]; value: object }>();
function keep<T extends object>(part: Part, from: unknown[], make: () => T): T {
  const last = made.get(part);
  if (last && from.every((value, i) => Object.is(value, last.from[i]))) return last.value as T;
  const value = make();
  made.set(part, { from, value });
  return value;
}

/** `pending` are songs downloaded before a reinstall and not fetched again yet. */
export function snapshot(pending: Song[]): Parts {
  const player = usePlayerStore.getState();
  const stats = useListeningStore.getState();
  const studio = useStudioStore.getState();
  const equalizer = useEqualizerStore.getState();
  const files = useLibraryStore.getState().playlists.find((p) => p.id === DOWNLOADED_PLAYLIST_ID)?.songs;

  return {
    playing: {
      songId: player.currentSong()?.id ?? null,
      // Where a restore that has not loaded yet will start, else where we are.
      position: Math.floor(player.resume?.seconds ?? player.position),
      shuffle: player.shuffle,
      repeat: player.repeat,
      smartShuffle: player.smartShuffle,
      volume: player.volume,
      playbackRate: player.playbackRate,
    },
    queue: keep(
      'queue',
      [player.queue, player.autoplayQueue, player.queuedIds, player.savedQueue, player.savedIndex, player.savedPosition],
      () => ({
        queue: portable(player.queue),
        autoplayQueue: portable(player.autoplayQueue),
        queuedIds: player.queuedIds,
        savedQueue: portable(player.savedQueue),
        savedIndex: player.savedIndex,
        savedPosition: player.savedPosition,
      }),
    ),
    history: keep('history', [player.recentlyPlayed], () => ({ recentlyPlayed: portable(player.recentlyPlayed) })),
    stats: keep('stats', [stats.totalSeconds, stats.days, stats.songs, stats.artists, stats.since], () => ({
      totalSeconds: stats.totalSeconds,
      days: stats.days,
      songs: stats.songs,
      artists: stats.artists,
      since: stats.since,
    })),
    settings: { settings: studio.settings, profile: studio.profile },
    equalizer: { enabled: equalizer.enabled, preset: equalizer.preset, custom: equalizer.custom },
    downloads: keep('downloads', [files, pending], () => {
      const downloaded = portable(files);
      const have = new Set(downloaded.map((song) => song.id));
      return { songs: [...downloaded, ...pending.filter((song) => !have.has(song.id))] };
    }),
  };
}

/** Put the saved parts on this phone. Downloads are fetched again only if asked. */
export function applyParts(parts: Partial<Parts>) {
  const { stats, settings, equalizer, queue, history, playing } = parts;
  if (stats) {
    const { totalSeconds = 0, days = {}, songs = {}, artists = {}, since = null } = stats;
    useListeningStore.setState({ totalSeconds, days, songs, artists, since, ...NOT_SYNCED, unsent: NO_STATS });
  }
  if (settings) {
    useStudioStore.setState((s) => ({
      settings: { ...s.settings, ...settings.settings },
      profile: { ...s.profile, ...settings.profile },
    }));
  }
  if (equalizer) useEqualizerStore.setState(equalizer);
  if (history) usePlayerStore.setState(history);
  if (!queue && !playing) return;

  usePlayerStore.setState((s) => {
    const next = { ...s, ...queue };
    const { songId, position = 0, ...options } = playing ?? {};
    const index = songId ? next.queue.findIndex((song: Song) => song.id === songId) : -1;
    const currentIndex = index >= 0 ? index : next.queue.length ? 0 : -1;
    const at = index >= 0 ? position : 0;
    return {
      ...queue,
      ...options,
      currentIndex,
      isPlaying: false,
      pendingPlay: false,
      position: at,
      duration: next.queue[currentIndex]?.durationSeconds ?? 0,
      resume: at > 0 ? { id: songId, seconds: at } : null,
      queueEpoch: s.queueEpoch + 1,
    };
  });
}

/** Back to a fresh install, so one listener's history never joins another's account. */
export function resetParts() {
  const fresh = usePlayerStore.getInitialState();
  applyParts({
    stats: (({ totalSeconds, days, songs, artists, since }) => ({ totalSeconds, days, songs, artists, since }))(
      useListeningStore.getInitialState(),
    ),
    settings: (({ settings, profile }) => ({ settings, profile }))(useStudioStore.getInitialState()),
    equalizer: (({ enabled, preset, custom }) => ({ enabled, preset, custom }))(useEqualizerStore.getInitialState()),
    history: { recentlyPlayed: [] },
    queue: { queue: [], autoplayQueue: [], queuedIds: [], savedQueue: [], savedIndex: -1, savedPosition: 0 },
    playing: {
      songId: null,
      position: 0,
      shuffle: fresh.shuffle,
      repeat: fresh.repeat,
      smartShuffle: fresh.smartShuffle,
      volume: fresh.volume,
      playbackRate: fresh.playbackRate,
    },
  });
}

/** Calls back when something worth saving soon changes. Listening time waits its turn. */
export function onPartsChanged(changed: () => void) {
  usePlayerStore.subscribe((s, p) => {
    if (
      s.currentSong()?.id !== p.currentSong()?.id ||
      s.isPlaying !== p.isPlaying ||
      s.seekToken !== p.seekToken ||
      s.queue !== p.queue ||
      s.savedQueue !== p.savedQueue ||
      s.shuffle !== p.shuffle ||
      s.repeat !== p.repeat ||
      s.smartShuffle !== p.smartShuffle ||
      s.volume !== p.volume ||
      s.playbackRate !== p.playbackRate
    ) {
      changed();
    }
  });
  useStudioStore.subscribe((s, p) => {
    if (s.settings !== p.settings || s.profile !== p.profile) changed();
  });
  useEqualizerStore.subscribe(changed);
  useLibraryStore.subscribe((s, p) => {
    if (s.playlists !== p.playlists) changed();
  });
}
