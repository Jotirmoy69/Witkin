/**
 * jamStore — listening together. A room is a private Supabase Realtime channel:
 * only signed-in listeners who know the code can join it.
 */

import TrackPlayer from '@rntp/player';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { create } from 'zustand';

import { JamSync, type JamDid, type JamMessage, type JamPlayer } from '@/lib/jam';
import { accountsAvailable, supabase } from '@/lib/supabase';
import { useDownloadStore } from '@/store/downloadStore';
import { useAccountStore } from '@/store/accountStore';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import { toast } from '@/store/toastStore';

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
}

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
  members: JamMember[];
  /** Milliseconds to play ahead of the others, for slow earbuds. */
  nudgeMs: number;
  guestsControl: boolean;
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
    const local = queue.map((song) => useDownloadStore.getState().getLocalSong(song));
    const index = local.findIndex((song) => song.id === songId);
    if (index < 0) return;
    usePlayerStore.getState().playQueue(local, index);
    if (!playing) usePlayerStore.getState().togglePlay();
  },
  setQueue: (queue, songId) => {
    const local = queue.map((song) => useDownloadStore.getState().getLocalSong(song));
    const currentIndex = local.findIndex((song) => song.id === songId);
    if (currentIndex >= 0) usePlayerStore.setState({ queue: local, currentIndex, autoplayQueue: [], queuedIds: [] });
  },
  setPlaying: (playing) => {
    const state = usePlayerStore.getState();
    if (playing !== (state.isPlaying || state.pendingPlay)) state.togglePlay();
  },
  seek: (seconds) => usePlayerStore.getState().seekTo(seconds),
};

let channel: RealtimeChannel | null = null;
let sync: JamSync | null = null;
let stoppers: (() => void)[] = [];
/** What this phone tells the room about itself. */
let presence: Presence = { name: 'Listener', photo: null, host: false, locked: false };
let counter = 0;
let lastReaction = 0;
let lastWarning = 0;

const empty = { code: null, joining: false, members: [], news: [], reactions: [], guestsControl: true };

function close() {
  stoppers.forEach((stop) => stop());
  stoppers = [];
  if (channel) void supabase.removeChannel(channel);
  channel = null;
  sync = null;
}

export const useJamStore = create<JamState>((set, get) => {
  const tell = (text: string) => set({ news: [{ id: ++counter, text }, ...get().news].slice(0, 4) });
  const float = (by: string, emoji: string) => set({ reactions: [...get().reactions, { id: ++counter, by, emoji }].slice(-12) });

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
    sync = new JamSync(me, isHost, player, (message: JamMessage) => {
      void room.send({ type: 'broadcast', event: 'jam', payload: message });
    });
    sync.nudge = get().nudgeMs / 1000;
    const account = useAccountStore.getState();
    presence = {
      name: account.name || useStudioStore.getState().profile.username || 'Listener',
      photo: account.photo,
      host: isHost,
      locked: false,
    };
    sync.name = presence.name;
    sync.onNews = (by, did, title) => tell(`${by} ${DID[did]}${did === 'song' && title ? ` ${title}` : ''}`);
    sync.onReact = float;
    sync.onBlocked = () => {
      if (Date.now() - lastWarning < 5000) return;
      lastWarning = Date.now();
      toast.info('The host has the controls.');
    };
    set({ news: [], reactions: [], guestsControl: true });

    const fail = (message: string) => {
      close();
      set(empty);
      toast.error(message);
    };

    let sawHost = isHost;
    let hostGone: ReturnType<typeof setTimeout> | null = null;
    stoppers.push(() => {
      if (hostGone) clearTimeout(hostGone);
    });
    // Nobody hosting means the code is wrong or the jam is over.
    const noHost = setTimeout(() => !sawHost && fail('No jam found with that code.'), 7000);
    stoppers.push(() => clearTimeout(noHost));

    room
      .on('broadcast', { event: 'jam' }, ({ payload }) => sync?.receive(payload as JamMessage))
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
            hostGone = setTimeout(() => fail('The host ended the jam.'), 15000);
          }
        }
        set({ members, code: sawHost ? code : null, joining: !sawHost });
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') return fail('Could not connect to the jam.');
        if (status !== 'SUBSCRIBED') return;
        void room.track(presence);
        sync?.measure();
        if (isHost) set({ code, isHost: true, joining: false });
      });

    set({ isHost });
    // Shuffle would send each phone to a different next song.
    const { shuffle, repeat } = usePlayerStore.getState();
    if (!isHost) usePlayerStore.setState({ shuffle: false, repeat: 'off' });

    let pings = 0;
    const clock = setInterval(() => {
      // Quickly at first, then occasionally.
      if (++pings <= 5 || pings % 15 === 0) sync?.measure();
      sync?.beat();
    }, 2000);
    const unsubscribe = usePlayerStore.subscribe(() => sync?.localChange());
    stoppers.push(() => clearInterval(clock), unsubscribe, () => {
      if (!isHost) usePlayerStore.setState({ shuffle, repeat });
    });
  }

  return {
    code: null,
    isHost: false,
    joining: false,
    members: [],
    nudgeMs: 0,
    guestsControl: true,
    news: [],
    reactions: [],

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
      if (accountsAvailable) await open(newCode(), true);
    },
    join: async (typed) => {
      const code = typed.trim().toUpperCase();
      if (!accountsAvailable) return;
      if (code.length !== CODE_LENGTH) return toast.error(`A jam code is ${CODE_LENGTH} letters.`);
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
