/**
 * jamStore — listening together. A room is a private Supabase Realtime channel:
 * only signed-in listeners who know the code can join it.
 */

import TrackPlayer from '@rntp/player';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { create } from 'zustand';

import { JamSync, type JamMessage, type JamPlayer } from '@/lib/jam';
import { accountsAvailable, supabase } from '@/lib/supabase';
import { useDownloadStore } from '@/store/downloadStore';
import { useAccountStore } from '@/store/accountStore';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import { toast } from '@/store/toastStore';

export interface JamMember {
  id: string;
  name: string;
  host: boolean;
}

interface JamState {
  code: string | null;
  isHost: boolean;
  joining: boolean;
  members: JamMember[];
  /** Milliseconds to play ahead of the others, for slow earbuds. */
  nudgeMs: number;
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

function close() {
  stoppers.forEach((stop) => stop());
  stoppers = [];
  if (channel) void supabase.removeChannel(channel);
  channel = null;
  sync = null;
}

export const useJamStore = create<JamState>((set, get) => {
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

    const fail = (message: string) => {
      close();
      set({ code: null, joining: false, members: [] });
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
        const members = Object.entries(room.presenceState<{ name: string; host: boolean }>()).map(([id, entries]) => ({
          id,
          name: entries[0]?.name ?? 'Listener',
          host: !!entries[0]?.host,
        }));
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
        const name = useAccountStore.getState().name || useStudioStore.getState().profile.username || 'Listener';
        void room.track({ name, host: isHost });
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
      set({ code: null, joining: false, members: [] });
    },
    nudge: (stepMs) => {
      const nudgeMs = Math.max(-1000, Math.min(1000, get().nudgeMs + stepMs));
      if (sync) sync.nudge = nudgeMs / 1000;
      set({ nudgeMs });
    },
  };
});
