/** AppendToJam — put a whole playlist at the end of the jam's queue. Shown only in a jam whose queue you may change. */

import { Heart, ListPlus, Music2, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { Artwork } from '@/components/ui/Artwork';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { ScrollFade } from '@/components/ui/ScrollFade';
import { Sheet } from '@/components/ui/Sheet';
import { Squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { haptics } from '@/lib/haptics';
import { useJamStore } from '@/store/jamStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useLikesStore } from '@/store/likesStore';
import type { Song } from '@/types';

const LABEL = 'Append Playlist in Jam';
const TILE = 48;

export const useJamQueueOpen = () => useJamStore((s) => s.code !== null && (s.isHost || s.guestsControl));

/** With `songs` it adds those; without, it asks which playlist. */
export function AppendToJamButton({ songs, label = LABEL, style }: { songs?: Song[]; label?: string; style?: StyleProp<ViewStyle> }) {
  const open = useJamQueueOpen();
  const append = useJamStore((s) => s.appendSongs);
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!open || songs?.length === 0) return null;

  const press = async () => {
    if (!songs) return setChoosing(true);
    haptics.impact();
    setBusy(true);
    await append(songs);
    setBusy(false);
  };

  return (
    <View style={style}>
      <Button label={label} variant="secondary" fullWidth loading={busy} icon={<ListPlus size={19} color={colors.ink} />} onPress={() => void press()} />
      {songs ? null : <AppendToJamSheet visible={choosing} onClose={() => setChoosing(false)} />}
    </View>
  );
}

export function AppendToJamSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { height } = useWindowDimensions();
  const append = useJamStore((s) => s.appendSongs);
  const playlists = useLibraryStore((s) => s.playlists);
  const liked = useLikesStore((s) => s.songs);

  const lists = [
    { id: 'liked', name: 'Liked', songs: liked, cover: undefined as string | undefined },
    ...[...playlists].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned)).map((p) => ({ id: p.id, name: p.name, songs: p.songs, cover: p.cover ?? p.songs.find((s) => s.thumbnail)?.thumbnail })),
  ].filter((list) => list.songs.length > 0);

  return (
    <Sheet visible={visible} onClose={onClose} tone="dark" place="dialog">
      <View style={{ paddingHorizontal: spacing.base, gap: spacing.xs }}>
        <Text variant="titleMd" color="onDark" accessibilityRole="header">
          {LABEL}
        </Text>
        <Text variant="bodySm" color="onDarkSoft">
          All its songs go to the end of the queue.
        </Text>
        <ScrollFade color={colors.canvasDeep}>
          {(fade) => (
            <ScrollView {...fade} style={{ maxHeight: height * 0.5 }} showsVerticalScrollIndicator={false}>
              {lists.length === 0 ? (
                <Text variant="bodySm" color="onDarkSoft" style={{ paddingVertical: spacing.lg, textAlign: 'center' }}>
                  Your playlists will show up here once they have songs.
                </Text>
              ) : (
                lists.map((list) => (
                  <PressableScale
                    key={list.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Append ${list.name} to the jam`}
                    scale={0.98}
                    onPress={() => {
                      haptics.impact();
                      onClose();
                      void append(list.songs);
                    }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs }}>
                    {list.cover ? (
                      <Artwork uri={list.cover} size={TILE} />
                    ) : (
                      <Squircle style={{ width: TILE, height: TILE, borderRadius: rounded.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceDarkElevated }}>
                        {list.id === 'liked' ? <Heart size={20} color={colors.onDark} fill={colors.onDark} /> : <Music2 size={20} color={colors.onDarkSoft} />}
                      </Squircle>
                    )}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text variant="titleSm" color="onDark" numberOfLines={1}>
                        {list.name}
                      </Text>
                      <Text variant="caption" color="onDarkSoft">
                        {list.songs.length === 1 ? '1 song' : `${list.songs.length} songs`}
                      </Text>
                    </View>
                    <Plus size={20} color={colors.onDarkSoft} />
                  </PressableScale>
                ))
              )}
            </ScrollView>
          )}
        </ScrollFade>
      </View>
    </Sheet>
  );
}
