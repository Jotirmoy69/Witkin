/**
 * One account, several devices, one of them playing. This is the logic only: the
 * network and the player are handed in, so it can be tried without either.
 *
 * The playing device tells the others what it does. Those follow it, and what
 * the listener does on them is asked of the playing one. A device that starts to
 * play by itself says so with `claim`, and whichever was playing stops.
 */

import type { Device } from '@/store/outputStore';
import type { RepeatMode, Song } from '@/types';

/** Everything needed to carry on with the music on another device. */
export interface Playback {
  songId: string | null;
  queue: Song[];
  autoplay: Song[];
  queuedIds: string[];
  playing: boolean;
  /** Still fetching: `position` means nothing yet. */
  loading: boolean;
  position: number;
  shuffle: boolean;
  repeat: RepeatMode;
  volume: number;
  /** Changes on every deliberate seek. */
  seekToken: number;
}

export type DeviceMessage =
  /** `lists` are left out when they have not changed since the last message. */
  | { type: 'state'; from: string; state: Omit<Playback, 'queue' | 'autoplay'>; lists?: Lists; print: string; claim: boolean; done: number }
  | { type: 'ask'; from: string; to: string; id: number; state: Playback; seek: boolean; sameLists: boolean }
  | { type: 'take'; from: string; to: string; state: Playback }
  | { type: 'hello'; from: string }
  | { type: 'library'; from: string };

interface Lists {
  queue: Song[];
  autoplay: Song[];
}

export interface DevicePlayer {
  view: () => Playback;
  /** Show what another device plays, silently. */
  mirror: (state: Playback) => void;
  /** Do here what was asked from another device. With `sameLists` the queue is left alone. */
  obey: (state: Playback, seek: boolean, sameLists: boolean) => void;
  /** Carry on with this here. */
  start: (state: Playback) => void;
  /** Stop making sound and follow `device`; null goes back to playing here, paused. */
  follow: (device: Device | null) => void;
}

/** Enough of a long queue to carry on with, small enough to send. */
const QUEUE_LIMIT = 200;
const AUTOPLAY_LIMIT = 20;
/** How long an answer may take before the other device's own word counts again. */
const ANSWER_MS = 4000;

const light = (songs: Song[]) => songs.map(({ localUri: _file, ...song }) => song);

function lists(state: Playback): Lists {
  const at = Math.max(0, state.queue.findIndex((s) => s.id === state.songId));
  const from = Math.max(0, at - 15);
  return { queue: light(state.queue.slice(from, from + QUEUE_LIMIT)), autoplay: light(state.autoplay.slice(0, AUTOPLAY_LIMIT)) };
}

const print = (l: Lists) => `${l.queue.map((s) => s.id).join()}|${l.autoplay.map((s) => s.id).join()}`;

const differs = (a: Playback, b: Playback) =>
  a.songId !== b.songId ||
  a.playing !== b.playing ||
  a.loading !== b.loading ||
  a.seekToken !== b.seekToken ||
  a.shuffle !== b.shuffle ||
  a.repeat !== b.repeat ||
  a.volume !== b.volume ||
  a.queuedIds !== b.queuedIds ||
  a.queue !== b.queue ||
  a.autoplay !== b.autoplay;

export class DeviceLink {
  /** Who is being followed. */
  following: Device | null = null;
  private devices: Device[] = [];
  private last: Playback;
  private applying = false;
  private sentLists = '';
  /** What the followed device's queue was when it last sent it. */
  private heard: Lists | null = null;
  private asked = 0;
  private askedAt = -Infinity;
  /** The newest request from each device that has been carried out. */
  private done = 0;

  constructor(
    readonly me: string,
    private readonly player: DevicePlayer,
    private readonly send: (message: DeviceMessage) => void,
    private readonly now: () => number = Date.now,
  ) {
    this.last = player.view();
  }

  /** The devices that are on, without this one. */
  setDevices(devices: Device[]) {
    const joined = devices.some((d) => !this.devices.some((known) => known.id === d.id));
    this.devices = devices;
    // Someone new has not heard the queue yet.
    if (joined) this.sentLists = '';
    if (joined && !this.following && this.player.view().playing) this.tell(false);
  }

  hello() {
    this.send({ type: 'hello', from: this.me });
  }

  /** Call now and then while playing, so the others' clocks stay right. */
  beat() {
    if (!this.following && this.player.view().playing) this.tell(false);
  }

  /** Call whenever the local player changes. */
  localChange() {
    const view = this.player.view();
    const before = this.last;
    this.last = view;
    if (this.applying || !differs(view, before)) return;

    if (this.following) {
      // Only the playing device knows whether the song is still loading.
      if (!differs({ ...view, loading: before.loading }, before)) return;
      this.askedAt = this.now();
      this.asked = Math.max(this.asked + 1, this.askedAt);
      const now = lists(view);
      const sameLists = !!this.heard && print(this.heard) === print(now);
      this.send({
        type: 'ask',
        from: this.me,
        to: this.following.id,
        id: this.asked,
        // The queue here may be only a part of the other device's.
        state: { ...view, ...(sameLists ? { queue: [], autoplay: [] } : now) },
        sameLists,
        seek: view.seekToken !== before.seekToken && view.songId === before.songId,
      });
      return;
    }
    this.tell(view.playing && !before.playing);
  }

  /** Move the music to this device or another. */
  moveTo(id: string) {
    const view = this.player.view();
    const state = { ...view, ...lists(view), playing: true };
    if (id === this.me) this.startHere(state);
    else if (id !== this.following?.id) this.send({ type: 'take', from: this.me, to: id, state });
  }

  /** The followed device has gone, or something else needs the player here. */
  release() {
    if (this.following) this.become(null);
  }

  receive(message: DeviceMessage) {
    if (message.type === 'hello') {
      this.sentLists = '';
      if (!this.following && this.player.view().songId && this.player.view().playing) this.tell(false);
      return;
    }
    if (message.type === 'take') {
      if (message.to === this.me) this.startHere(message.state);
      return;
    }
    if (message.type === 'ask') {
      if (message.to !== this.me || this.following) return;
      this.quietly(() => this.player.obey(message.state, message.seek, message.sameLists));
      this.done = message.id;
      this.tell(false);
      return;
    }
    if (message.type === 'state') this.hear(message);
  }

  private hear({ from, state, lists: sent, print: expected, claim, done }: Extract<DeviceMessage, { type: 'state' }>) {
    if (this.following?.id !== from) {
      const device = this.devices.find((d) => d.id === from) ?? { id: from, name: 'Another device', kind: 'phone' as const };
      // Two may have started at once; only a fresh start takes over from one that is playing.
      const busy = this.following !== null || this.player.view().playing;
      if (!state.playing || (busy && !claim)) return;
      this.heard = null;
      this.become(device);
    }
    if (sent) this.heard = sent;
    if (!this.heard || print(this.heard) !== expected) return this.hello();
    // Older news than what was just asked for would flick the buttons back.
    if (done < this.asked && this.now() - this.askedAt < ANSWER_MS) return;
    this.quietly(() => this.player.mirror({ ...state, ...this.heard! }));
  }

  private startHere(state: Playback) {
    this.following = null;
    this.quietly(() => this.player.start(state));
    this.sentLists = '';
    this.tell(true);
  }

  private become(device: Device | null) {
    this.following = device;
    this.asked = 0;
    this.askedAt = -Infinity;
    this.quietly(() => this.player.follow(device));
  }

  private quietly(change: () => void) {
    this.applying = true;
    try {
      change();
    } finally {
      this.last = this.player.view();
      this.applying = false;
    }
  }

  private tell(claim: boolean) {
    const { queue: _queue, autoplay: _autoplay, ...state } = this.player.view();
    const now = lists({ ...state, queue: _queue, autoplay: _autoplay });
    const key = print(now);
    this.send({ type: 'state', from: this.me, state, print: key, claim, done: this.done, ...(key === this.sentLists ? null : { lists: now }) });
    this.sentLists = key;
  }
}
