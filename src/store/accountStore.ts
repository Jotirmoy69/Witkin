/**
 * accountStore — the signed-in listener and keeping their library in the cloud.
 * Everything else they have is kept by `cloudStateStore`.
 *
 * `owner` is whose library is on this phone, and `dirty` says it has changes the
 * cloud has not seen. Together they decide which copy wins:
 *  · first sign-in on this phone: both are combined
 *  · same listener, unsaved changes: the phone's copy is saved
 *  · otherwise: the cloud's copy is taken
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '@supabase/supabase-js';
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { mergeLibraries, toCloud, type CloudLibrary } from '@/lib/cloudLibrary';
import { accountsAvailable, GOOGLE_WEB_CLIENT_ID, supabase } from '@/lib/supabase';
import { startStateSync, syncState } from '@/store/cloudStateStore';
import { DOWNLOADED_PLAYLIST_ID, MAX_PLAYLISTS, MAX_SONGS, useLibraryStore } from '@/store/libraryStore';
import { useLikesStore } from '@/store/likesStore';
import { toast } from '@/store/toastStore';

interface AccountState {
  email: string | null;
  /** Name and picture from the Google account. */
  name: string | null;
  photo: string | null;
  owner: string | null;
  dirty: boolean;
  busy: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const phoneLibrary = (): CloudLibrary => ({
  playlists: useLibraryStore.getState().playlists,
  likedSongs: useLikesStore.getState().songs,
  likedArtists: useLikesStore.getState().artists,
});

const fingerprint = () => JSON.stringify(toCloud(phoneLibrary()));

/** The library as last looked at, to tell real changes from downloads and the like. */
let seen = '';
let applying = false;
/** Each column of the library as last sent, while the app runs. */
const sentColumns: Record<string, string> = {};

function googleProfile(user: User | null | undefined) {
  const info = (user?.user_metadata ?? {}) as { full_name?: string; name?: string; avatar_url?: string; picture?: string };
  return {
    email: user?.email ?? 'your Google account',
    name: info.full_name ?? info.name ?? null,
    photo: info.avatar_url ?? info.picture ?? null,
  };
}

function applyToPhone(library: CloudLibrary) {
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
  useLikesStore.setState({ songs: library.likedSongs, artists: library.likedArtists });
  seen = fingerprint();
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
      busy: false,

      signIn: async () => {
        set({ busy: true });
        try {
          await GoogleSignin.hasPlayServices();
          const response = await GoogleSignin.signIn();
          if (!isSuccessResponse(response) || !response.data.idToken) return;
          const { data, error } = await supabase.auth.signInWithIdToken({
            provider: 'google',
            token: response.data.idToken,
          });
          if (error) throw error;
          set(googleProfile(data.user));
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

      signOut: async () => {
        set({ busy: true });
        try {
          // Unsaved changes would be lost if someone else signed in next.
          if (!(await syncLibrary()) || !(await syncState())) {
            toast.error('Could not save your library. Connect to the internet and try again.');
            return;
          }
          await supabase.auth.signOut({ scope: 'local' });
          await GoogleSignin.signOut();
          set({ email: null, name: null, photo: null });
        } finally {
          set({ busy: false });
        }
      },
    }),
    {
      name: 'witkin-account',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ email: state.email, name: state.name, photo: state.photo, owner: state.owner, dirty: state.dirty }),
    },
  ),
);

async function runSync(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return false;
  // Also fills these in for someone who signed in before the app kept them.
  useAccountStore.setState(googleProfile(user));

  const before = fingerprint();
  const { owner, dirty } = useAccountStore.getState();
  // With changes of our own to send, the saved copy is not read: ours replaces it.
  const sending = owner === user.id && dirty;
  const { data: row, error } = await supabase
    .from('user_library')
    .select(sending ? 'user_id' : 'playlists, liked_songs, liked_artists')
    .returns<{ playlists?: CloudLibrary['playlists']; liked_songs?: CloudLibrary['likedSongs']; liked_artists?: CloudLibrary['likedArtists'] }[]>()
    .maybeSingle();
  if (error) throw error;
  // Something changed while we waited: go again with the newer copy.
  if (fingerprint() !== before) return runSync();

  const cloud: CloudLibrary = {
    playlists: row?.playlists ?? [],
    likedSongs: row?.liked_songs ?? [],
    likedArtists: row?.liked_artists ?? [],
  };
  const sameOwner = owner === user.id;
  let push: CloudLibrary | null = null;

  if (owner === null) {
    push = mergeLibraries(toCloud(phoneLibrary()), cloud);
    applyToPhone(push);
  } else if (sameOwner && (dirty || !row)) {
    push = toCloud(phoneLibrary());
  } else {
    applyToPhone(cloud);
  }
  useAccountStore.setState({ owner: user.id });

  if (push) {
    const sent = fingerprint();
    const columns = { playlists: push.playlists, liked_songs: push.likedSongs, liked_artists: push.likedArtists };
    const now = Object.entries(columns).map(([name, value]) => [name, JSON.stringify(value)] as const);
    // A column that has not changed since we last sent it is left out.
    const changed = now.filter(([name, text]) => !row || sentColumns[name] !== `${user.id}${text}`);
    const saved = changed.length
      ? await supabase
          .from('user_library')
          .upsert({ user_id: user.id, ...Object.fromEntries(changed.map(([name]) => [name, columns[name as keyof typeof columns]])) })
      : { error: null };
    if (saved.error) {
      useAccountStore.setState({ dirty: true });
      throw saved.error;
    }
    for (const [name, text] of changed) sentColumns[name] = `${user.id}${text}`;
    useAccountStore.setState({ dirty: fingerprint() !== sent });
  } else {
    useAccountStore.setState({ dirty: false });
  }
  return true;
}

let queue: Promise<boolean> = Promise.resolve(true);

/** One sync at a time. False when the library could not be saved. */
function syncLibrary(): Promise<boolean> {
  queue = queue.then(() =>
    runSync().catch((error) => {
      console.warn('Library sync failed', error);
      // Two libraries merged at sign-in can be over what an account may keep.
      if (String((error as { message?: string }).message).includes('user_library_limits')) {
        toast.error(`Your library is not being saved: keep up to ${MAX_PLAYLISTS} playlists and ${MAX_SONGS} songs.`);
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
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
  // Syncing before the saved library is read would overwrite the cloud with an empty one.
  await Promise.all([hydrated(useLibraryStore), hydrated(useLikesStore), hydrated(useAccountStore)]);
  seen = fingerprint();

  let timer: ReturnType<typeof setTimeout> | null = null;
  const changed = () => {
    if (applying) return;
    const next = fingerprint();
    if (next === seen) return;
    seen = next;
    useAccountStore.setState({ dirty: true });
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void syncLibrary(), 3000);
  };
  useLibraryStore.subscribe(changed);
  useLikesStore.subscribe(changed);
  AppState.addEventListener('change', (state) => {
    if (state === 'active' || useAccountStore.getState().dirty) void syncLibrary();
  });
  void syncLibrary();
  void startStateSync();
}
