/**
 * devicesStore — the listener's other devices. They meet in a private Realtime
 * channel that only their account can join; `DeviceLink` decides who plays.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { devicePlayer } from '@/lib/devicePlayer';
import { DeviceLink, type DeviceMessage } from '@/lib/devices';
import { accountsAvailable, supabase } from '@/lib/supabase';
import { deviceKind, deviceName } from '@/lib/thisDevice';
import { onLibrarySaved, syncLibrary, useAccountStore } from '@/store/accountStore';
import { useJamStore } from '@/store/jamStore';
import { useOutputStore, type Device } from '@/store/outputStore';
import { usePlayerStore } from '@/store/playerStore';
import { appSettled } from '@/store/settled';
import { toast } from '@/store/toastStore';

/** Changes come in bursts, such as a volume drag; one message covers them. */
const GATHER_MS = 120;
const BEAT_MS = 5000;
const TICK_MS = 500;
/** A connection that blips comes back; give it a moment. */
const GONE_MS = 12_000;
const RETRY_MS = 60_000;
const MOVE_MS = 8000;
/** What the other devices are told about as it changes; the position goes along now and then. */
const TOLD = ['queue', 'autoplayQueue', 'queuedIds', 'currentIndex', 'isPlaying', 'pendingPlay', 'isBuffering', 'shuffle', 'repeat', 'volume', 'seekToken'] as const;

interface DevicesState {
  /** This device, for as long as the app is installed. */
  id: string;
  /** The others that are on now. */
  others: Device[];
  moveTo: (device: Device | null) => void;
  setVolume: (volume: number) => void;
}

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

let link: DeviceLink | null = null;
let channel: RealtimeChannel | null = null;
let stoppers: (() => void)[] = [];

export const useDevicesStore = create<DevicesState>()(
  persist(
    (_set, get) => ({
      id: newId(),
      others: [],
      moveTo: (device) => {
        if (!link) return;
        const song = usePlayerStore.getState().currentSong();
        if (!song) return toast.info('Play a song first.');
        // Files on one device cannot be fetched by another.
        if (song.source === 'local') return toast.info('This song is a file, so it only plays on the device it is on.');
        link.moveTo(device?.id ?? get().id);
        if (!device) return;
        setTimeout(() => {
          if (useOutputStore.getState().elsewhere?.id !== device.id) toast.error(`Could not reach ${device.name}.`);
        }, MOVE_MS);
      },
      setVolume: (volume) => {
        if (!useOutputStore.getState().elsewhere) return usePlayerStore.getState().setVolume(volume);
        useOutputStore.setState({ volume: Math.min(100, Math.max(0, Math.round(volume))) });
      },
    }),
    {
      name: 'witkin-device',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ id }) => ({ id }),
    },
  ),
);

function disconnect() {
  stoppers.forEach((stop) => stop());
  stoppers = [];
  link?.release();
  link = null;
  if (channel) void supabase.removeChannel(channel);
  channel = null;
  useDevicesStore.setState({ others: [] });
}

const inJam = () => useJamStore.getState().code !== null || useJamStore.getState().joining;

async function connect() {
  disconnect();
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user || channel) return;
  await supabase.realtime.setAuth();

  const me = useDevicesStore.getState().id;
  const room = supabase.channel(`devices:${user.id}`, {
    config: { private: true, broadcast: { self: false }, presence: { key: me } },
  });
  channel = room;
  const send = (message: DeviceMessage) => {
    // Alone, there is nobody to tell.
    if (useDevicesStore.getState().others.length) void room.send({ type: 'broadcast', event: 'device', payload: message });
  };
  const own = new DeviceLink(me, devicePlayer, send);
  link = own;

  let gather: ReturnType<typeof setTimeout> | null = null;
  const changed = () => {
    if (inJam()) return;
    gather ??= setTimeout(() => {
      gather = null;
      own.localChange();
    }, GATHER_MS);
  };
  /** What was done here counts before any news that comes in. */
  const settle = () => {
    if (!gather) return;
    clearTimeout(gather);
    gather = null;
    own.localChange();
  };
  let gone: ReturnType<typeof setTimeout> | null = null;
  const cancelGone = () => {
    if (gone) clearTimeout(gone);
    gone = null;
  };
  let joined = false;
  let lost: ReturnType<typeof setTimeout> | null = null;
  /** Refused or offline. Trying again every second would only use up battery. */
  const retryLater = () => {
    disconnect();
    const retry = setTimeout(() => void connect(), RETRY_MS);
    stoppers.push(() => clearTimeout(retry));
  };
  const presence = { name: deviceName, kind: deviceKind };
  let jamming = inJam();
  const beat = setInterval(() => !inJam() && useDevicesStore.getState().others.length && own.beat(), BEAT_MS);
  // Between messages the followed song moves on by itself.
  const tick = setInterval(() => {
    const { isPlaying, position, duration, setPosition } = usePlayerStore.getState();
    if (own.following && isPlaying) setPosition(Math.min(position + TICK_MS / 1000, duration || Infinity));
  }, TICK_MS);
  stoppers = [
    () => {
      if (gather) clearTimeout(gather);
      cancelGone();
      if (lost) clearTimeout(lost);
      clearInterval(beat);
      clearInterval(tick);
    },
    usePlayerStore.subscribe((s, p) => {
      // Looking asks the native player, which waits for the screen, so not for every tick of the clock.
      if (TOLD.some((field) => s[field] !== p[field])) changed();
    }),
    useOutputStore.subscribe(changed),
    // A jam has its own idea of who plays what.
    useJamStore.subscribe(() => {
      if (inJam() === jamming) return;
      jamming = inJam();
      if (!jamming) {
        own.setDevices(useDevicesStore.getState().others);
        return void room.track(presence);
      }
      own.release();
      void room.untrack();
    }),
    onLibrarySaved(() => send({ type: 'library', from: me })),
  ];

  room
    .on('broadcast', { event: 'device' }, ({ payload }) => {
      const message = payload as DeviceMessage;
      if (message.type === 'library') void syncLibrary();
      else if (!inJam()) {
        settle();
        own.receive(message);
      }
    })
    .on('presence', { event: 'sync' }, () => {
      const others = Object.entries(room.presenceState<Omit<Device, 'id'>>())
        .filter(([id]) => id !== me)
        .map(([id, list]) => ({ id, name: list[0].name, kind: list[0].kind }));
      useDevicesStore.setState({ others });
      // In a jam this would invite them to follow a player that does not answer.
      if (!inJam()) own.setDevices(others);
      if (others.some((d) => d.id === own.following?.id)) cancelGone();
      else if (own.following) gone ??= setTimeout(() => own.release(), GONE_MS);
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        joined = true;
        if (lost) clearTimeout(lost);
        lost = null;
        if (!jamming) void room.track(presence);
        own.hello();
        // What was saved elsewhere while this device was cut off went unheard.
        void syncLibrary();
      } else if (status === 'CHANNEL_ERROR' && channel === room) {
        // A dropped connection joins again by itself.
        if (joined) lost ??= setTimeout(retryLater, GONE_MS);
        else retryLater();
      }
    });
}

let started = false;

/** Called once from the root layout. */
export function startDevices() {
  if (!accountsAvailable || started) return;
  started = true;
  const begin = () => {
    let email = useAccountStore.getState().email;
    useAccountStore.subscribe((s) => {
      if (s.email === email) return;
      email = s.email;
      void (email ? connect() : disconnect());
    });
    const opened = email;
    if (!opened) return;
    void appSettled().then(() => {
      if (email === opened && !channel) void connect();
    });
  };
  const ready = [useDevicesStore, useAccountStore, usePlayerStore].map(
    (store) =>
      new Promise<void>((resolve) => {
        if (store.persist.hasHydrated()) resolve();
        else store.persist.onFinishHydration(() => resolve());
      }),
  );
  void Promise.all(ready).then(begin);
}
