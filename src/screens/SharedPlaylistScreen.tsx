/** SharedPlaylistScreen — a friend's playlist, opened from their link. */

import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Artwork } from '@/components/ui/Artwork';
import { Button, HeaderActionButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { haptics } from '@/lib/haptics';
import { fetchSharedPlaylist, type SharedPlaylist } from '@/lib/sharePlaylist';
import { accountsAvailable } from '@/lib/supabase';
import { goToTab } from '@/lib/goToTab';
import { useAccountStore } from '@/store/accountStore';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useBusy } from '@/store/busyStore';

export function SharedPlaylistScreen() {
  const { code = '' } = useLocalSearchParams<{ code: string }>();
  const email = useAccountStore((s) => s.email);
  const signIn = useAccountStore((s) => s.signIn);
  const mine = useLibraryStore((s) => s.playlists.find((p) => p.sharedFrom === code.toUpperCase() || p.shareCode === code.toUpperCase()));
  const [shared, setShared] = useState<SharedPlaylist | null>();
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    setShared(undefined);
    fetchSharedPlaylist(code.toUpperCase()).then(setShared, () => setFailed(true));
  }, [code]);

  useBusy('shared', accountsAvailable && email && shared === undefined && !failed ? 'Loading' : null);

  // A link may arrive before signing in; only a signed-in listener can fetch.
  useEffect(() => {
    if (accountsAvailable && email) load();
  }, [email, load]);

  const add = () => {
    if (!shared) return;
    const { addPlaylist, setPlaylistCover, setSharedFrom } = useLibraryStore.getState();
    const playlist = addPlaylist(shared.name, shared.songs);
    if (!playlist) return;
    setSharedFrom(playlist.id, code.toUpperCase());
    if (shared.cover) setPlaylistCover(playlist.id, shared.cover);
    haptics.success();
    router.replace({ pathname: '/playlist/[id]', params: { id: playlist.id } });
  };

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <HeaderActionButton label="Go to Library" onPress={() => goToTab('/library')}>
          <ChevronLeft size={22} color={colors.body} />
        </HeaderActionButton>
      </View>

      {!accountsAvailable ? (
        <EmptyState title="Shared playlists open in the Android app" />
      ) : !email ? (
        <EmptyState title="Sign in to open this playlist" actionLabel="Continue with Google" onAction={() => void signIn()} />
      ) : failed ? (
        <EmptyState title="Could not load this playlist" message="Check your internet connection." actionLabel="Try again" onAction={load} />
      ) : shared === undefined ? (
        <ActivityIndicator color={colors.ink} style={{ marginTop: spacing.xl }} />
      ) : shared === null ? (
        <EmptyState title="Playlist not found" message="Ask your friend to share it again." />
      ) : (
        <>
          <View style={{ alignItems: 'center', gap: spacing.sm, padding: spacing.base }}>
            <Artwork size={180} uri={shared.cover ?? shared.songs[0]?.thumbnail} />
            <Text variant="displayMd" style={{ textAlign: 'center' }}>
              {shared.name}
            </Text>
            <Text variant="bodySm" color="muted">
              {shared.songs.length} {shared.songs.length === 1 ? 'song' : 'songs'}
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              {mine ? (
                <Button label="Open in Library" onPress={() => router.replace({ pathname: '/playlist/[id]', params: { id: mine.id } })} />
              ) : (
                <Button label="Add to my library" onPress={add} />
              )}
              <Button
                label="Play"
                variant="secondary"
                onPress={() => shared.songs.length > 0 && usePlayerStore.getState().playQueue(shared.songs, 0)}
              />
            </View>
          </View>
          {shared.songs.map((song) => (
            <SongRow key={song.id} song={song} context={shared.songs} />
          ))}
        </>
      )}
    </Screen>
  );
}

export default SharedPlaylistScreen;
