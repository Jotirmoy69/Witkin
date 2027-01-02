/**
 * Keeping several phones on the same song. This is the logic only: the network
 * and the player are handed in, so it can be tried without either.
 *
 * Whoever does something (play, pause, seek, skip, queue) sends the new state and
 * the others follow. The host also sends it every few seconds to correct drift,
 * and its clock is the one positions are timed against.
 */

import type { Song } from '@/types';

export interface PlayerView {
  queue: Song[];
  songId: string | null;
  playing: boolean;
  /** Seconds into the song. */
  position: number;
  duration: number;
  /** Still fetching or buffering: the position means nothing yet. */
  loading: boolean;
  /** Changes on every deliberate seek. */
  seekToken: number;
}

export interface JamPlayer {
  view: () => PlayerView;
  /** Start `songId` from this queue, or just replace the queue around it. */
  load: (queue: Song[], songId: string, playing: boolean) => void;
  setQueue: (queue: Song[], songId: string) => void;
  setPlaying: (playing: boolean) => void;
  seek: (seconds: number) => void;
  /** Put songs at the end of the queue; gives how many were not in it yet. */
  append: (songs: Song[]) => number;
}

/** What someone did, for the room's activity feed. */
export type JamDid = 'song' | 'play' | 'pause' | 'seek' | 'queue';

export type JamMessage =
  | {
      type: 'state';
      queue: Song[];
      songId: string;
      playing: boolean;
      position: number;
      loading: boolean;
      at: number;
      beat: boolean;
      fromHost: boolean;
      by?: string;
      did?: JamDid;
      /** How many songs were added at once. */
      added?: number;
      /** How many songs wait behind the part of the queue that is sent. */
      more?: number;
      /** From a guest: the songs it knew of before the change, by id. What is missing now was removed. */
      had?: string[];
    }
  | { type: 'react'; emoji: string; by: string }
  | { type: 'hello' }
  | { type: 'ping'; from: string; t0: number }
  | { type: 'pong'; to: string; t0: number; host: number };

/** How far out of step a phone may be before it jumps. */
export const DRIFT_SECONDS = 0.35;
/** A jump rebuffers, so leave the player alone for a moment afterwards. */
const SETTLE_MS = 3000;
/** Enough of a long queue to carry on with, small enough to send. */
const QUEUE_LIMIT = 60;

/** A song as others can use it: without where its file is on this phone. */
export const shareable = ({ localUri: _file, ...song }: Song): Song => song;

/** The part of the queue around `songId` that is sent, and how many songs come after it. */
function sharedPart(queue: Song[], songId: string | null, files: boolean): { part: Song[]; more: number } {
  const all = queue.filter((s) => files || s.source !== 'local');
  const at = Math.max(0, all.findIndex((s) => s.id === songId));
  const from = Math.max(0, at - 10);
  return { part: all.slice(from, from + QUEUE_LIMIT).map(shareable), more: Math.max(0, all.length - from - QUEUE_LIMIT) };
}

const sharedQueue = (queue: Song[], songId: string | null, files: boolean) => sharedPart(queue, songId, files).part;

/**
 * A guest only knows part of a long queue, so what it sends back must not shorten it:
 * the songs it could not see stay before and after its part.
 */
export function mergeQueue(whole: Song[], part: Song[], had: string[]): Song[] {
  const inPart = new Set(part.map((s) => s.id));
  const known = new Set(had);
  const kept = had.filter((id) => inPart.has(id)).length;
  // Little in common: another queue was started.
  if (kept === 0 || kept * 2 < Math.min(had.length, part.length)) return part;
  const first = whole.findIndex((s) => inPart.has(s.id));
  if (first < 0) return part;
  const after = whole.slice(first).filter((s) => !inPart.has(s.id) && !known.has(s.id));
  return [...whole.slice(0, first), ...part, ...after];
}

const ids = (queue: Song[]) => queue.map((s) => s.id).join();

export class JamSync {
  private last: PlayerView;
  private applying = false;
  /** Guest clock + offset = host clock. */
  private offset = 0;
  private bestTrip = Infinity;
  private settledAt = -Infinity;
  /** Host time of the newest change taken or made; older news is ignored. */
  private changedAt = 0;
  /** Seconds to run ahead, to make up for slow earbuds. */
  nudge = 0;
  /** This listener's name, sent with what they do. */
  name = '';
  /** Only the host's controls count. */
  locked = false;
  /** The host sends its song files along, so those can be shared too. */
  files = false;
  onNews?: (by: string, did: JamDid, title: string, added?: number) => void;
  /** Guest: how many songs of the host's queue are not shown here. */
  onMore?: (more: number) => void;
  onReact?: (by: string, emoji: string) => void;
  /** A guest tried something while the host has the controls. */
  onBlocked?: () => void;

  constructor(
    private readonly id: string,
    private readonly isHost: boolean,
    private readonly player: JamPlayer,
    private readonly send: (message: JamMessage) => void,
    private readonly now: () => number = Date.now,
  ) {
    this.last = player.view();
  }

  private hostNow() {
    return this.now() + this.offset;
  }

  /** Call often until a good measurement is in, then now and then. */
  measure() {
    if (!this.isHost) this.send({ type: 'ping', from: this.id, t0: this.now() });
  }

  hello() {
    this.send({ type: 'hello' });
  }

  /** Host only: the regular correction. */
  beat() {
    if (this.isHost) this.publish(this.player.view(), true);
  }

  /** Put songs at the end of the queue for everyone. `by` is who asked for it. */
  append(songs: Song[], by = this.name): number {
    const before = this.player.view().songId;
    this.applying = true;
    let added = 0;
    try {
      added = this.player.append(songs);
    } finally {
      this.last = this.player.view();
      this.applying = false;
    }
    if (added === 0) return 0;
    this.changedAt = this.hostNow();
    this.publish(this.last, false, before === this.last.songId ? 'queue' : 'song', { by, added });
    return added;
  }

  private publish(view: PlayerView, beat: boolean, did?: JamDid, extra?: { by?: string; added?: number; had?: string[] }) {
    const song = view.queue.find((s) => s.id === view.songId);
    // A file on this phone cannot be played on anyone else's.
    if (!view.songId || !song || (song.source === 'local' && !this.files)) return;
    const { part, more } = sharedPart(view.queue, view.songId, this.files);
    this.send({
      type: 'state',
      queue: part,
      more: this.isHost ? more : undefined,
      songId: view.songId,
      playing: view.playing,
      position: view.position,
      loading: view.loading,
      at: this.hostNow(),
      beat,
      fromHost: this.isHost,
      by: beat ? undefined : this.name,
      did,
      ...extra,
    });
  }

  react(emoji: string) {
    this.send({ type: 'react', emoji, by: this.name });
  }

  /** Call whenever the local player changes. */
  localChange() {
    const view = this.player.view();
    const before = this.last;
    this.last = view;
    if (this.applying) return;

    const skipped = view.songId !== before.songId;
    const changed =
      skipped ||
      view.playing !== before.playing ||
      view.seekToken !== before.seekToken ||
      ids(view.queue) !== ids(before.queue);
    if (!changed) return;
    // A song running out happens on every phone; only the host's next song counts.
    if (!this.isHost && skipped && before.duration > 0 && before.duration - before.position < 3) return;

    const did: JamDid = skipped
      ? 'song'
      : view.playing !== before.playing
        ? view.playing ? 'play' : 'pause'
        : view.seekToken !== before.seekToken ? 'seek' : 'queue';
    if (!this.isHost && this.locked) {
      // The next correction from the host puts this phone back.
      if (did !== 'queue') this.onBlocked?.();
      return;
    }
    this.changedAt = this.hostNow();
    const had = this.isHost ? undefined : sharedQueue(before.queue, before.songId, this.files).map((s) => s.id);
    this.publish(view, false, did, had && { had });
  }

  receive(message: JamMessage) {
    if (message.type === 'ping') {
      if (this.isHost) this.send({ type: 'pong', to: message.from, t0: message.t0, host: this.now() });
      return;
    }
    if (message.type === 'pong') {
      if (message.to !== this.id) return;
      const trip = this.now() - message.t0;
      // The quickest round trip gives the truest reading.
      if (trip < this.bestTrip) {
        this.bestTrip = trip;
        this.offset = message.host + trip / 2 - this.now();
      }
      return;
    }
    if (message.type === 'hello') {
      this.beat();
      return;
    }
    if (message.type === 'react') {
      this.onReact?.(message.by, message.emoji);
      return;
    }
    if (this.locked && !message.fromHost) return;
    // A correction sent before our own change reached the host must not undo it.
    if (message.beat && message.at < this.changedAt + 1000 && this.changedAt > 0) return;
    if (!message.beat) this.changedAt = message.at;
    if (message.fromHost && !this.isHost) this.onMore?.(message.more ?? 0);
    this.apply(message);
    if (!message.beat && message.by && message.did) {
      this.onNews?.(message.by, message.did, message.queue.find((s) => s.id === message.songId)?.title ?? '', message.added);
    }
  }

  private apply(state: Extract<JamMessage, { type: 'state' }>) {
    this.applying = true;
    try {
      let view = this.player.view();
      // Versions up to 1.4.3 do not say what they knew of; it was much the same as what is sent from here.
      const had = state.had ?? sharedQueue(view.queue, view.songId, this.files).map((s) => s.id);
      const queue = state.fromHost ? state.queue : mergeQueue(view.queue, state.queue, had);
      if (view.songId !== state.songId) {
        this.player.load(queue, state.songId, state.playing);
        this.settledAt = -Infinity;
        return;
      }
      const mine = state.fromHost ? sharedQueue(view.queue, state.songId, this.files) : view.queue;
      if (ids(mine) !== ids(queue)) this.player.setQueue(queue, state.songId);
      if (view.playing !== state.playing) this.player.setPlaying(state.playing);

      view = this.player.view();
      if (view.loading || state.loading) return;
      const elapsed = state.playing ? Math.max(0, this.hostNow() - state.at) / 1000 : 0;
      const target = state.position + elapsed + (state.playing ? this.nudge : 0);
      const settled = !state.beat || this.now() - this.settledAt > SETTLE_MS;
      if (settled && Math.abs(view.position - target) > DRIFT_SECONDS) {
        this.player.seek(target);
        this.settledAt = this.now();
      }
    } finally {
      this.last = this.player.view();
      this.applying = false;
    }
  }
}
