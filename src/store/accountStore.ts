/**
 * accountStore — the signed-in listener and keeping their library in the cloud.
 * Everything else they have is kept by `cloudStateStore`.
 *
 * `owner` is whose library is on this phone, and `dirty` says it has changes the
 * cloud has not seen. Together they decide which copy wins:
 *  · first sign-in on this phone: both are combined
 *  · same listener, unsaved changes: they are added to whatever the cloud has,
 *    using `base`, the library as it was when the two last matched
 *  · otherwise: the cloud's copy is taken
 */

import type { User } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { mergeLibraries, toCloud, type CloudLibrary } from '@/lib/cloudLibrary';
import { desktop, isDesktop } from '@/desktop/bridge';
import { cancelGoogle, prepareGoogle, signInWithGoogle, signOutOfGoogle } from '@/lib/googleAccount';
import { mergeChanges, sameContents, toBase, type LibraryBase } from '@/lib/libraryMerge';
import { accountsAvailable, supabase } from '@/lib/supabase';
import { startStateSync, syncState } from '@/store/cloudStateStore';
import { DOWNLOADED_PLAYLIST_ID, MAX_PLAYLISTS, MAX_SONGS, useLibraryStore } from '@/store/libraryStore';
import { useLikesStore } from '@/store/likesStore';
import { savedJson } from '@/store/savedJson';
import { appSettled } from '@/store/settled';
import { toast } from '@/store/toastStore';

interface AccountState {
  email: string | null;
  /** Name and picture from the Google account. */
  name: string | null;
  photo: string | null;
  owner: string | null;
  dirty: boolean;
  base: LibraryBase | null;
  /** When the cloud's copy was last changed, as far as this device knows. */
  version: string | null;
  /** Chose to go on without an account, where that is possible. */
  skipped: boolean;
  skip: () => void;
  busy: boolean;
  signIn: () => Promise<void>;
  /** Stops waiting for the browser. */
  cancelSignIn: () => void;
  signOut: () => Promise<void>;
}

const phoneLibrary = (): CloudLibrary => ({
  playlists: useLibraryStore.getState().playlists,
  likedSongs: useLikesStore.getState().songs,
  likedArtists: useLikesStore.getState().artists,
});

/** A playlist or list is replaced when it changes, so the text of one that has not is used again. */
const texts = new WeakMap<object, string>();
function textOf(part: object, library: Partial<CloudLibrary>): string {
  let text = texts.get(part);
  if (text === undefined) {
    text = JSON.stringify(toCloud({ playlists: [], likedSongs: [], likedArtists: [], ...library }));
    texts.set(part, text);
  }
  return text;
}

const fingerprint = ({ playlists, likedSongs, likedArtists } = phoneLibrary()) =>
  [
    ...playlists.filter((p) => p.id !== DOWNLOADED_PLAYLIST_ID).map((p) => textOf(p, { playlists: [p] })),
    textOf(likedSongs, { likedSongs }),
    textOf(likedArtists, { likedArtists }),
  ].join('\n');

/** The library as last looked at, to tell real changes from downloads and the like. */
let seen = phoneLibrary();
let applying = false;
const listeners = new Set<() => void>();

/** Calls back after this device has saved a change for the others to fetch. */
export const onLibrarySaved = (saved: () => void) => {
  listeners.add(saved);
  return () => listeners.delete(saved);
};

function googleProfile(user: User | null | undefined) {
  const info = (user?.user_metadata ?? {}) as { full_name?: string; name?: string; avatar_url?: string; picture?: string };
  return {
    email: user?.email ?? 'your Google account',
    name: info.full_name ?? info.name ?? null,
    photo: info.avatar_url ?? info.picture ?? null,
  };
}

/** `mine`: what is here belongs to the same listener, or to nobody yet. */
function applyToPhone(library: CloudLibrary, mine: boolean) {
  applying = true;
  const current = useLibraryStore.getState().playlists;
  const downloaded = current.filter((p) => p.id === DOWNLOADED_PLAYLIST_ID);
  // Keep the downloaded file of any song that already has one.
  const files = new Map(current.flatMap((p) => p.songs).map((s) => [s.id, s.localUri]));
  // Songs that are files on this phone never go to the cloud, so carry them over.
  const onlyHere = new Map(current.map((p) => [p.id, p.songs.filter((s) => s.source === 'local')]));
  const playlists = library.playlists.map((p) => ({
    ...p,
    songs: [
      ...p.songs.map((s) => (files.get(s.id) ? { ...s, localUri: files.get(s.id) } : s)),
      ...(onlyHere.get(p.id) ?? []),
    ],
  }));
  useLibraryStore.setState({ playlists: [...downloaded, ...playlists] });
  const likedSongs = [...library.likedSongs];
  if (mine) {
    useLikesStore.getState().songs.forEach((song, i) => {
      if (song.source === 'local') likedSongs.splice(i, 0, song);
    });
  }
  useLikesStore.setState({ songs: likedSongs, artists: library.likedArtists });
  seen = phoneLibrary();
  applying = false;
}

export const useAccountStore = create<AccountState>()(
  persist(
    (set) => ({
      email: null,
      name: null,
      photo: null,
      owner: null,
      dirty: false,
      base: null,
      version: null,
      skipped: false,
      busy: false,

      skip: () => set({ skipped: true }),

      signIn: async () => {
        set({ busy: true });
        try {
          const user = await signInWithGoogle();
          if (!user) return;
          set(googleProfile(user));
          await syncLibrary();
          await syncState();
        } catch (error) {
          console.warn('Google sign-in failed', error);
          // The code says which side refused: '10' is a Google client set up wrongly.
          const { code, message } = error as { code?: string | number; message?: string };
          toast.error(`Could not sign in (${code ?? message ?? 'unknown'}).`);
        } finally {
          set({ busy: false });
        }
      },

      cancelSignIn: cancelGoogle,

      signOut: async () => {
        set({ busy: true });
        try {
          // Unsaved changes would be lost if someone else signed in next.
          if (!(await syncLibrary()) || !(await syncState())) {
            if (refused) tellRefused();
            else toast.error('Could not save your library. Connect to the internet and try again.');
            return;
          }
          await supabase.auth.signOut({ scope: 'local' });
          await signOutOfGoogle();
          set({ email: null, name: null, photo: null });
        } finally {
          set({ busy: false });
        }
      },
    }),
    {
      name: 'witkin-account',
      // Every sync fills in the same account again.
      storage: savedJson(),
      partialize: (state) => ({ email: state.email, name: state.name, photo: state.photo, owner: state.owner, dirty: state.dirty, base: state.base, version: state.version, skipped: state.skipped }),
    },
  ),
);

interface LibraryRow {
  playlists: CloudLibrary['playlists'];
  liked_songs: CloudLibrary['likedSongs'];
  liked_artists: CloudLibrary['likedArtists'];
  updated_at: string;
}

const EMPTY: CloudLibrary = { playlists: [], likedSongs: [], likedArtists: [] };

async function runSync(): Promise<boolean> {
  const { data, error: unsure } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) {
    // The server ended the session. Without this the app would look signed in and never save
    // again; the library stays, with its unsaved changes, for signing in again.
    if (!unsure && useAccountStore.getState().email) useAccountStore.setState({ email: null, name: null, photo: null });
    return false;
  }
  // Also fills these in for someone who signed in before the app kept them.
  useAccountStore.setState(googleProfile(user));

  const before = fingerprint();
  const { owner, dirty, base, version } = useAccountStore.getState();
  const sameOwner = owner === user.id;

  // The small question first: most of the time nothing has changed anywhere.
  const head = await supabase.from('user_library').select('updated_at').maybeSingle<{ updated_at: string }>();
  if (head.error) throw head.error;
  const unchanged = sameOwner && !!head.data && head.data.updated_at === version;
  if (unchanged && !dirty && fingerprint() === before) return true;

  const { data: row, error } = unchanged || !head.data
    ? { data: null, error: null }
    : await supabase
        .from('user_library')
        .select('playlists, liked_songs, liked_artists, updated_at')
        .maybeSingle<LibraryRow>();
  if (error) throw error;
  // Something changed while we waited: go again with the newer copy.
  if (fingerprint() !== before) return runSync();

  const mine = toCloud(phoneLibrary());
  const cloud = row ? { playlists: row.playlists, likedSongs: row.liked_songs, likedArtists: row.liked_artists } : EMPTY;
  let result = cloud;
  if (owner === null) result = mergeLibraries(mine, cloud);
  else if (unchanged || (sameOwner && !head.data)) result = mine;
  else if (sameOwner && dirty) result = base ? mergeChanges(base, mine, cloud) : mergeLibraries(mine, cloud);
  if (result !== mine) applyToPhone(result, sameOwner || owner === null);
  const sent = fingerprint();

  let savedAt = row?.updated_at ?? head.data?.updated_at ?? null;
  const columns = { playlists: result.playlists, liked_songs: result.likedSongs, liked_artists: result.likedArtists };
  // Against what the cloud is known to hold, so an unchanged column is not sent again.
  const known = unchanged && base ? { playlists: base.playlists, liked_songs: base.likedSongs, liked_artists: base.likedArtists } : null;
  const now = toBase(result);
  const nowBase = { playlists: now.playlists, liked_songs: now.likedSongs, liked_artists: now.likedArtists };
  const changed = (Object.keys(columns) as (keyof typeof columns)[]).filter((name) =>
    known ? !sameContents(known[name], nowBase[name]) : !row || !sameContents(row[name], columns[name]),
  );

  if (changed.length && (owner === null || dirty || !head.data)) {
    const values = Object.fromEntries(changed.map((name) => [name, columns[name]]));
    const table = supabase.from('user_library');
    // Only over the copy we looked at: another device may have saved in the meantime.
    const saved = head.data
      ? await table.update(values).eq('user_id', user.id).eq('updated_at', savedAt!).select('updated_at').maybeSingle<{ updated_at: string }>()
      : await table.insert({ user_id: user.id, ...values }).select('updated_at').maybeSingle<{ updated_at: string }>();
    if (saved.error || !saved.data) {
      // What is here now holds our changes and the cloud's, so that is what it is compared with next time.
      useAccountStore.setState({ owner: user.id, dirty: true, ...(row ? { base: toBase(cloud), version: savedAt } : null) });
      if (saved.error) throw saved.error;
      return runSync();
    }
    savedAt = saved.data.updated_at;
    listeners.forEach((listener) => listener());
  }
  useAccountStore.setState({ owner: user.id, dirty: fingerprint() !== sent, base: now, version: savedAt });
  return true;
}

let queue: Promise<boolean> = Promise.resolve(true);

/** The library is over what an account may keep, so saving it was turned down. */
let refused = false;
const tellRefused = () =>
  toast.error(`Your library is not being saved: keep up to ${MAX_PLAYLISTS} playlists and ${MAX_SONGS} songs.`);

/** One sync at a time. False when the library could not be saved. */
export function syncLibrary(): Promise<boolean> {
  queue = queue.then(() =>
    runSync()
      .then((saved) => {
        if (saved) refused = false;
        return saved;
      })
      .catch((error) => {
        console.warn('Library sync failed', error);
        // Two libraries merged at sign-in can be over what an account may keep. Said once, not at every try.
        if (/user_library_(limits|size)/.test(String((error as { message?: string }).message))) {
          if (!refused) tellRefused();
          refused = true;
        }
        return false;
      }),
  );
  return queue;
}

function hydrated(store: { persist: { hasHydrated: () => boolean; onFinishHydration: (fn: () => void) => () => void } }) {
  return new Promise<void>((resolve) => {
    if (store.persist.hasHydrated()) return resolve();
    const stop = store.persist.onFinishHydration(() => {
      stop();
      resolve();
    });
  });
}

let started = false;

/** Called once from the root layout. */
export async function startLibrarySync(): Promise<void> {
  if (!accountsAvailable || started) return;
  started = true;
  prepareGoogle();
  // Syncing before the saved library is read would overwrite the cloud with an empty one.
  await Promise.all([hydrated(useLibraryStore), hydrated(useLikesStore), hydrated(useAccountStore)]);
  seen = phoneLibrary();

  let timer: ReturnType<typeof setTimeout> | null = null;
  const changed = () => {
    if (applying) return;
    const before = seen;
    seen = phoneLibrary();
    if (fingerprint(seen) === fingerprint(before)) return;
    useAccountStore.setState({ dirty: true });
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void syncLibrary(), 3000);
  };
  useLibraryStore.subscribe(changed);
  useLikesStore.subscribe(changed);
  AppState.addEventListener('change', (state) => {
    if (state === 'active' || useAccountStore.getState().dirty) void syncLibrary();
  });
  // A window can stay open for days, with nothing to say the phone has changed something.
  if (isDesktop) setInterval(() => void syncLibrary(), 60_000);
  // Closing the window would hold back the last changes until the app is opened again.
  desktop?.onClosing(async () => {
    await Promise.all([syncLibrary(), syncState()]);
  });
  // Nobody waits for these, and both go through everything that is saved.
  await appSettled();
  void syncLibrary();
  void startStateSync();
}
