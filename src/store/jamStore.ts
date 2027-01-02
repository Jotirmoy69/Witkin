/**
 * jamStore — listening together. A room is a private Supabase Realtime channel:
 * only signed-in listeners who know the code can join it. With no internet the
 * room is the host's hotspot instead (see `@/lib/hotspot`), and guests listen.
 */

import TrackPlayer from '@rntp/player';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { create } from 'zustand';

import { JamSync, shareable, type JamDid, type JamMessage, type JamPlayer } from '@/lib/jam';
import { guestHotspot, hostHotspot, findHost, neighbours, type Peer } from '@/lib/hotspot';
import { hotspotNet, incomingSongs, ownAddress, readSong } from '@/lib/hotspotFiles';
import { accountsAvailable, supabase } from '@/lib/supabase';
import { useDownloadStore } from '@/store/downloadStore';
import { useAccountStore } from '@/store/accountStore';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import { toast } from '@/store/toastStore';
import type { Song } from '@/types';

/** A connection that drops for a moment comes back. */
const BLIP_MS = 15_000;
/** A message holds only so much, so a long playlist goes to the host in parts. */
const SONGS_A_MESSAGE = 150;
/** As many as a playlist can have. */
const MOST_SONGS = 3000;
const SIGN_IN_FIRST = 'Sign in with Google in Studio to use Jam.';

export interface JamMember {
  id: string;
  name: string;
  photo: string | null;
  host: boolean;
}

export interface JamNews {
  id: number;
  text: string;
}

export interface JamReaction {
  id: number;
  emoji: string;
  by: string;
}

interface Presence {
  name: string;
  photo: string | null;
  host: boolean;
  /** Host only: guests listen but don't control. */
  locked: boolean;
  /** Host only: takes whole playlists (`SongsMessage`). Versions up to 1.4.3 don't. */
  takesSongs?: boolean;
}

/** A guest's playlist for the host to add. It has its own event, which older versions never see. */
interface SongsMessage {
  from: string;
  by: string;
  batch: number;
  songs: Song[];
  /** Which part this is, from 0, and how many there are: they may not arrive in order. */
  part: number;
  parts: number;
}

const songCount = (n: number) => (n === 1 ? '1 song' : `${n} songs`);

const DID: Record<JamDid, string> = {
  song: 'played',
  play: 'pressed play',
  pause: 'paused',
  seek: 'skipped within the song',
  queue: 'changed the queue',
};

interface JamState {
  code: string | null;
  isHost: boolean;
  joining: boolean;
  /** A hotspot jam: no code, no internet. */
  offline: boolean;
  /** Guest without internet: the host's song is still on its way. */
  fetching: boolean;
  hostOffline: () => Promise<void>;
  joinOffline: () => Promise<void>;
  members: JamMember[];
  /** Milliseconds to play ahead of the others, for slow earbuds. */
  nudgeMs: number;
  guestsControl: boolean;
  /** Guest: songs waiting at the host that are not in the queue here yet. */
  more: number;
  /** Puts a whole playlist at the end of the jam's queue. */
  appendSongs: (songs: Song[]) => Promise<void>;
  /** Host only. Gives false, and says so, to a guest. */
  mayClear: () => boolean;
  /** Newest first. */
  news: JamNews[];
  reactions: JamReaction[];
  react: (emoji: string) => void;
  dropReaction: (id: number) => void;
  setGuestsControl: (allowed: boolean) => void;
  start: () => Promise<void>;
  join: (code: string) => Promise<void>;
  leave: () => void;
  nudge: (stepMs: number) => void;
}

// No 0/O or 1/I, so a code can be read out loud.
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const newCode = () => Array.from({ length: CODE_LENGTH }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

/** Songs the host has sent so far, by id. Null except for a guest on a hotspot. */
let received: Map<string, string> | null = null;

const onThisPhone = (queue: Parameters<JamPlayer['setQueue']>[0]) => {
  if (!received) return queue.map((song) => useDownloadStore.getState().getLocalSong(song));
  // Nothing can be streamed here, so the queue is only what has arrived.
  return queue.filter((song) => received!.has(song.id)).map((song) => ({ ...song, localUri: received!.get(song.id) }));
};

const player: JamPlayer = {
  view: () => {
    const state = usePlayerStore.getState();
    const loading = state.pendingPlay || state.isBuffering;
    return {
      queue: state.queue,
      songId: state.currentSong()?.id ?? null,
      playing: state.isPlaying || state.pendingPlay,
      // The store's position is up to half a second old; ask the player itself.
      position: loading ? state.position : TrackPlayer.getProgress().position,
      duration: state.duration,
      loading,
      seekToken: state.seekToken,
    };
  },
  load: (queue, songId, playing) => {
    const local = onThisPhone(queue);
    const index = local.findIndex((song) => song.id === songId);
    if (index < 0) {
      // Don't carry on with the old song while the new one is on its way.
      const state = usePlayerStore.getState();
      if (received && (state.isPlaying || state.pendingPlay)) state.togglePlay();
      return;
    }
    usePlayerStore.getState().playQueue(local, index);
    if (!playing) usePlayerStore.getState().togglePlay();
  },
  setQueue: (queue, songId) => {
    const local = onThisPhone(queue);
    const currentIndex = local.findIndex((song) => song.id === songId);
    const same = local.map((s) => s.id).join() === usePlayerStore.getState().queue.map((s) => s.id).join();
    if (currentIndex >= 0 && !same) usePlayerStore.setState({ queue: local, currentIndex, autoplayQueue: [], queuedIds: [] });
  },
  setPlaying: (playing) => {
    const state = usePlayerStore.getState();
    if (playing !== (state.isPlaying || state.pendingPlay)) state.togglePlay();
  },
  seek: (seconds) => usePlayerStore.getState().seekTo(seconds),
  append: (songs) => usePlayerStore.getState().queueAll(songs.map((song) => useDownloadStore.getState().getLocalSong(song))),
};

let channel: RealtimeChannel | null = null;
let sync: JamSync | null = null;
let stoppers: (() => void)[] = [];
/** What this phone tells the room about itself. */
let presence: Presence = { name: 'Listener', photo: null, host: false, locked: false };
/** Guest: hands songs to the host. Null when the host's version does not take them. */
let handOver: ((songs: Song[]) => Promise<boolean>) | null = null;
let counter = 0;
let lastReaction = 0;
let lastWarning = 0;

const empty = { code: null, isHost: false, joining: false, offline: false, fetching: false, members: [], news: [], reactions: [], guestsControl: true, more: 0 };

function close() {
  stoppers.forEach((stop) => stop());
  stoppers = [];
  if (channel) void supabase.removeChannel(channel);
  channel = null;
  sync = null;
  received = null;
  handOver = null;
}

export const useJamStore = create<JamState>((set, get) => {
  const tell = (text: string) => set({ news: [{ id: ++counter, text }, ...get().news].slice(0, 4) });
  const float = (by: string, emoji: string) => set({ reactions: [...get().reactions, { id: ++counter, by, emoji }].slice(-12) });

  const myName = () => useAccountStore.getState().name || useStudioStore.getState().profile.username || 'Listener';

  /** The parts of a jam that are the same over the internet and over a hotspot. */
  function listen(me: string, isHost: boolean, send: (message: JamMessage) => void) {
    sync = new JamSync(me, isHost, player, send);
    sync.nudge = get().nudgeMs / 1000;
    sync.name = presence.name;
    sync.onNews = (by, did, title, added) =>
      tell(added ? `${by} added ${songCount(added)}` : `${by} ${DID[did]}${did === 'song' && title ? ` ${title}` : ''}`);
    sync.onMore = (more) => {
      if (more !== get().more) set({ more });
    };
    sync.onReact = float;
    sync.onBlocked = () => {
      if (Date.now() - lastWarning < 5000) return;
      lastWarning = Date.now();
      toast.info('The host has the controls.');
    };

    // Shuffle would send each phone to a different next song, and the host past the order on screen.
    const { shuffle, repeat } = usePlayerStore.getState();
    usePlayerStore.setState(isHost ? { shuffle: false } : { shuffle: false, repeat: 'off' });

    let pings = 0;
    const clock = setInterval(() => {
      // Quickly at first, then occasionally.
      if (++pings <= 5 || pings % 15 === 0) sync?.measure();
      sync?.beat();
    }, 2000);
    const unsubscribe = usePlayerStore.subscribe(() => sync?.localChange());
    stoppers.push(() => clearInterval(clock), unsubscribe, () => {
      usePlayerStore.setState(isHost ? { shuffle } : { shuffle, repeat });
    });
    return sync;
  }

  const fail = (message: string) => {
    close();
    set(empty);
    toast.error(message);
  };

  const toMember = (peer: Peer): JamMember => ({ id: peer.id, name: peer.name, photo: null, host: !!peer.host });
  /** Says who came and went, then shows the new list. */
  function showMembers(members: JamMember[], me: string) {
    const before = get().members;
    if (before.length) {
      for (const m of members) if (m.id !== me && !before.some((b) => b.id === m.id)) tell(`${m.name} joined`);
      for (const b of before) if (!members.some((m) => m.id === b.id)) tell(`${b.name} left`);
    }
    set({ members });
  }

  async function hostOffline() {
    const net = hotspotNet();
    if (!net) return toast.error('Update Witkin to jam without internet.');
    close();
    presence = { name: myName(), photo: null, host: true, locked: true };
    const me = { id: `host:${Date.now().toString(36)}`, name: presence.name };
    const server = hostHotspot({
      net,
      me,
      read: (id, offset, length) => readSong(usePlayerStore.getState().queue, id, offset, length),
      onMessage: (message) => sync?.receive(message),
      onPeers: (peers) => {
        showMembers([toMember({ ...me, host: true }), ...peers.map(toMember)], me.id);
        sync?.beat();
      },
      onError: () => fail('Could not start the jam. Close Witkin fully and try again.'),
    });
    const jam = listen(me.id, true, server.send);
    jam.files = true;
    jam.locked = true;
    stoppers.push(server.close);
    set({ ...empty, code: 'HOTSPOT', offline: true, isHost: true, guestsControl: false, members: [toMember({ ...me, host: true })] });
  }

  async function joinOffline() {
    const net = hotspotNet();
    if (!net) return toast.error('Update Witkin to jam without internet.');
    close();
    set({ ...empty, joining: true, offline: true });
    let cancelled = false;
    stoppers.push(() => (cancelled = true));
    const socket = await findHost(net, neighbours(await ownAddress()));
    // Left, or started another jam, while looking.
    if (cancelled) return void socket?.destroy();
    if (!socket) return fail('No jam found. Join the host\u2019s hotspot, turn mobile data off and try again.');

    presence = { name: myName(), photo: null, host: false, locked: true };
    const me = { id: `guest:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: presence.name };
    const songs = new Map<string, string>();
    received = songs;
    /** The host's current song, so it is clear when it is still on the way. */
    let playing = '';
    const guest = guestHotspot({
      socket,
      me,
      create: incomingSongs(),
      onMessage: (message) => {
        if (message.type === 'state') {
          playing = message.songId;
          const at = message.queue.findIndex((s) => s.id === playing);
          guest.want(message.queue.slice(at, at + 4).map((s) => s.id).filter((id) => !songs.has(id)));
          set({ fetching: !songs.has(playing) });
        }
        sync?.receive(message);
      },
      onPeers: (peers) => showMembers(peers.map(toMember), me.id),
      onSong: (id, uri) => {
        if (!uri) return;
        songs.set(id, uri);
        if (id !== playing) return;
        set({ fetching: false });
        // Ask the host where the song has got to.
        sync?.hello();
      },
      onClose: () => fail('The host ended the jam.'),
    });
    const jam = listen(me.id, false, guest.send);
    jam.files = true;
    jam.locked = true;
    stoppers.push(guest.close);
    set({ code: 'HOTSPOT', joining: false, guestsControl: false });
    jam.measure();
    jam.hello();
  }

  async function open(code: string, isHost: boolean) {
    close();
    set({ joining: true });
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) {
      set({ joining: false });
      toast.error('Sign in again to use Jam.');
      return;
    }
    await supabase.realtime.setAuth();

    const me = `${user.id}:${Date.now().toString(36)}`;
    const room = supabase.channel(`jam:${code}`, {
      config: { private: true, broadcast: { self: false }, presence: { key: me } },
    });
    channel = room;
    const account = useAccountStore.getState();
    presence = {
      name: account.name || useStudioStore.getState().profile.username || 'Listener',
      photo: account.photo,
      host: isHost,
      locked: false,
      takesSongs: isHost,
    };
    set({ news: [], reactions: [], guestsControl: true, offline: false, members: [], more: 0 });
    listen(me, isHost, (message) => {
      void room.send({ type: 'broadcast', event: 'jam', payload: message });
    });

    const sendSongs = async (songs: Song[]) => {
      const batch = Date.now();
      for (let at = 0; at < songs.length; at += SONGS_A_MESSAGE) {
        const payload: SongsMessage = {
          from: me,
          by: presence.name,
          batch,
          songs: songs.slice(at, at + SONGS_A_MESSAGE),
          part: at / SONGS_A_MESSAGE,
          parts: Math.ceil(songs.length / SONGS_A_MESSAGE),
        };
        if ((await room.send({ type: 'broadcast', event: 'songs', payload })) !== 'ok') return false;
      }
      return true;
    };
    /** Host: the parts that have come in of each guest's newest playlist. */
    const arriving = new Map<string, { batch: number; songs: Song[][] }>();
    const takeSongs = ({ from, by, batch, songs, part, parts }: SongsMessage) => {
      if (!isHost || !sync || sync.locked || !Array.isArray(songs) || !(parts <= MOST_SONGS / SONGS_A_MESSAGE)) return;
      let list = arriving.get(from);
      if (list?.batch !== batch) arriving.set(from, (list = { batch, songs: [] }));
      list.songs[part] = songs;
      if (Object.keys(list.songs).length < parts) return;
      arriving.delete(from);
      const all = list.songs.flat();
      const added = sync.append(all.filter((s) => s?.id && s.source !== 'local').map(shareable), by);
      if (added) tell(`${by} added ${songCount(added)}`);
    };

    let sawHost = isHost;
    let hostGone: ReturnType<typeof setTimeout> | null = null;
    let joined = false;
    let lost: ReturnType<typeof setTimeout> | null = null;
    stoppers.push(() => {
      if (lost) clearTimeout(lost);
      if (hostGone) clearTimeout(hostGone);
    });
    // Nobody hosting means the code is wrong or the jam is over.
    const noHost = setTimeout(() => !sawHost && fail('No jam found with that code.'), 7000);
    stoppers.push(() => clearTimeout(noHost));

    room
      .on('broadcast', { event: 'jam' }, ({ payload }) => sync?.receive(payload as JamMessage))
      .on('broadcast', { event: 'songs' }, ({ payload }) => takeSongs(payload as SongsMessage))
      .on('presence', { event: 'sync' }, () => {
        const entries = Object.entries(room.presenceState<Presence>()).map(([id, list]) => ({ id, ...list[list.length - 1] }));
        const members: JamMember[] = entries.map((e) => ({ id: e.id, name: e.name ?? 'Listener', photo: e.photo ?? null, host: !!e.host }));
        const before = get().members;
        if (get().code) {
          for (const m of members) if (m.id !== me && !before.some((b) => b.id === m.id)) tell(`${m.name} joined`);
          for (const b of before) if (!members.some((m) => m.id === b.id)) tell(`${b.name} left`);
        }
        const host = entries.find((e) => e.host);
        if (!isHost && host && sync) {
          sync.locked = !!host.locked;
          handOver = host.takesSongs ? sendSongs : null;
          set({ guestsControl: !host.locked });
        }
        const hasHost = members.some((m) => m.host);
        if (hasHost && !sawHost) {
          sawHost = true;
          sync?.hello();
        }
        // A host whose connection blips comes back; give them a moment.
        if (!isHost && get().code) {
          if (hasHost && hostGone) {
            clearTimeout(hostGone);
            hostGone = null;
          } else if (!hasHost && !hostGone) {
            hostGone = setTimeout(() => fail('The host ended the jam.'), BLIP_MS);
          }
        }
        set({ members, code: sawHost ? code : null, joining: !sawHost });
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          if (!joined) return fail('Could not connect to the jam.');
          // Changing from Wi-Fi to mobile data drops the connection; it joins again by itself.
          lost ??= setTimeout(() => fail('Lost the connection to the jam.'), BLIP_MS);
          return;
        }
        if (status !== 'SUBSCRIBED') return;
        if (lost) clearTimeout(lost);
        lost = null;
        if (joined && !isHost) sync?.hello();
        joined = true;
        void room.track(presence);
        sync?.measure();
        if (isHost) set({ code, isHost: true, joining: false });
      });

    set({ isHost });
  }

  return {
    code: null,
    isHost: false,
    joining: false,
    offline: false,
    fetching: false,
    hostOffline,
    joinOffline,
    members: [],
    nudgeMs: 0,
    guestsControl: true,
    more: 0,
    news: [],
    reactions: [],

    mayClear: () => {
      if (!get().code || get().isHost) return true;
      toast.info('Only the host can clear the queue.');
      return false;
    },
    appendSongs: async (songs) => {
      const { code, isHost, offline, guestsControl } = get();
      if (!sync || !code) return;
      if (!isHost && !guestsControl) return void toast.info('The host has the controls.');
      // Over the internet a file of this phone is no use to the others; over a hotspot only files are.
      const { getLocalSong } = useDownloadStore.getState();
      const usable = songs.filter((s) => (offline ? s.source === 'local' || !!getLocalSong(s).localUri : s.source !== 'local')).slice(0, MOST_SONGS);
      if (usable.length === 0) {
        return void toast.error(offline ? 'Only downloaded songs play in a hotspot jam.' : 'These songs are only on this device, so friends can\u2019t hear them.');
      }
      if (!isHost && handOver) {
        const sent = await handOver(usable.map(shareable)).catch(() => false);
        if (sent) toast.info(`Added ${songCount(usable.length)} to the jam.`);
        else toast.error('Could not reach the jam. Try again.');
        return;
      }
      const added = sync.append(usable);
      if (added === 0) return void toast.info('These songs are already in the queue.');
      const left = songs.length - usable.length;
      toast.info(`Added ${songCount(added)} to the jam.${left ? ` ${songCount(left)} can\u2019t be shared.` : ''}`);
    },
    react: (emoji) => {
      // The free plan limits messages, so a held finger can't flood the room.
      if (!sync || Date.now() - lastReaction < 350) return;
      lastReaction = Date.now();
      sync.react(emoji);
      float(presence.name, emoji);
    },
    dropReaction: (id) => set({ reactions: get().reactions.filter((r) => r.id !== id) }),
    setGuestsControl: (allowed) => {
      if (!sync || !channel || !get().isHost) return;
      sync.locked = !allowed;
      presence = { ...presence, locked: !allowed };
      void channel.track(presence);
      set({ guestsControl: allowed });
    },

    start: async () => {
      if (!accountsAvailable) return;
      if (!useAccountStore.getState().email) return toast.error(SIGN_IN_FIRST);
      await open(newCode(), true);
    },
    join: async (typed) => {
      const code = typed.trim().toUpperCase();
      if (!accountsAvailable) return;
      if (code.length !== CODE_LENGTH) return toast.error(`A jam code is ${CODE_LENGTH} letters.`);
      if (!useAccountStore.getState().email) return toast.error(SIGN_IN_FIRST);
      await open(code, false);
    },
    leave: () => {
      close();
      set(empty);
    },
    nudge: (stepMs) => {
      const nudgeMs = Math.max(-1000, Math.min(1000, get().nudgeMs + stepMs));
      if (sync) sync.nudge = nudgeMs / 1000;
      set({ nudgeMs });
    },
  };
});
