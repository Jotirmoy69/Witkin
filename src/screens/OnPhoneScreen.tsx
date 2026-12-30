/** OnPhoneScreen — the audio files already on this phone, played like any song. */

import { TopFade } from '@/components/ui/TopFade';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Linking, RefreshControl, View } from 'react-native';
import { ChevronLeft, Play, Shuffle } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { loadLocalMusic, type LocalMusic } from '@/lib/localMusic';
import { shuffled } from '@/lib/utils';

export function OnPhoneScreen() {
  const insets = useSafeAreaInsets();
  const [music, setMusic] = useState<LocalMusic>();
  const [refreshing, setRefreshing] = useState(false);
  const { play } = useSongActions();
  /** The permission is asked for once per visit, not every time the screen is seen again. */
  const asked = useRef(false);

  const load = useCallback(async (ask: boolean) => setMusic(await loadLocalMusic(ask)), []);

  useFocusEffect(
    useCallback(() => {
      void load(!asked.current);
      asked.current = true;
      // Coming back from the settings, or from adding files, shows the change.
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void load(false);
      });
      return () => sub.remove();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load(false);
    setRefreshing(false);
  };

  const songs = music?.status === 'ready' ? music.songs : [];
  const playAll = (list = songs) => {
    if (list.length > 0) play(list[0], list);
  };

  const header = (
    <View style={{ paddingHorizontal: spacing.base, marginBottom: spacing.base }}>
      <IconButton label="Back" onPress={() => router.back()} style={{ marginLeft: -8 }}>
        <ChevronLeft size={26} color={colors.ink} />
      </IconButton>
      <Text variant="displayMd" style={{ marginTop: spacing.base }}>
        On this phone
      </Text>
      {songs.length > 0 ? (
        <>
          <Text variant="caption" color="muted">
            {songs.length} {songs.length === 1 ? 'song' : 'songs'}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.base }}>
            <Button label="Play" icon={<Play size={16} color={colors.onPrimary} fill={colors.onPrimary} />} onPress={() => playAll()} />
            <Button label="Shuffle" variant="outline" icon={<Shuffle size={16} color={colors.ink} />} onPress={() => playAll(shuffled(songs))} />
          </View>
        </>
      ) : null}
    </View>
  );

  return (
    <>
      <FlatList
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={{ paddingTop: insets.top + spacing.sm, paddingBottom: 160 }}
        data={songs}
        keyExtractor={(song) => song.id}
        ListHeaderComponent={header}
        ListEmptyComponent={<State music={music} onAllow={() => void load(true)} />}
        refreshControl={
          music?.status === 'ready' ? (
            <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[colors.ink]} />
          ) : undefined
        }
        renderItem={({ item }) => <SongRow song={item} context={songs} />}
      />
      <TopFade />
    </>
  );
}

function State({ music, onAllow }: { music: LocalMusic | undefined; onAllow: () => void }) {
  if (!music) return <ActivityIndicator color={colors.ink} style={{ marginTop: spacing.xl }} />;
  switch (music.status) {
    case 'denied':
      return music.blocked ? (
        <EmptyState
          title="Music access is off"
          message="Allow Witkins to read music and audio in the phone's settings, under Permissions."
          actionLabel="Open settings"
          onAction={() => void Linking.openSettings()}
        />
      ) : (
        <EmptyState
          title="Music access is needed"
          message="Witkins reads only the audio files on this phone, to list and play them."
          actionLabel="Allow access"
          onAction={onAllow}
        />
      );
    case 'unsupported':
      return <EmptyState title="Not available here" message="Playing files from the phone works on Android only." />;
    case 'outdated':
      return <EmptyState title="Update needed" message="This version of the app cannot read the phone's music. Install the latest one." />;
    case 'error':
      return <EmptyState title="Could not read the music" message="Something went wrong on this phone." actionLabel="Try again" onAction={onAllow} />;
    default:
      return <EmptyState title="No music found" message="Songs saved on this phone show up here. Ringtones and short clips are left out." />;
  }
}

export default OnPhoneScreen;
