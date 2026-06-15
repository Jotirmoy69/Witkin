/**
 * SongMenu — the long-press / "more" context menu for a song (Spotify-style).
 * Wires every action to the stores via useSongActions. Hosts its own
 * Add-to-playlist dialog so any caller just needs to toggle `visible`.
 */

import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Heart, ListPlus, ListEnd, Play, CirclePlus, Radio } from 'lucide-react-native';

import { AddToPlaylistDialog } from '@/components/ui/AddToPlaylistDialog';
import { Artwork } from '@/components/ui/Artwork';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { useLibraryStore } from '@/store/libraryStore';
import type { Song } from '@/types';

export interface SongMenuProps {
  song: Song | null;
  visible: boolean;
  onClose: () => void;
}

interface Row {
  key: string;
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
}

export function SongMenu({ song, visible, onClose }: SongMenuProps) {
  const { play, playNext, queue, like, startRadio } = useSongActions();
  const isLiked = useLibraryStore((s) => (song ? s.isLiked(song.id) : false));
  const [addOpen, setAddOpen] = useState(false);

  if (!song) return null;

  const run = (fn: () => void) => () => {
    fn();
    onClose();
  };

  const rows: Row[] = [
    { key: 'play', label: 'Play now', icon: <Play size={20} color={colors.ink} />, onPress: run(() => play(song)) },
    { key: 'next', label: 'Play next', icon: <ListEnd size={20} color={colors.ink} />, onPress: run(() => playNext(song)) },
    { key: 'queue', label: 'Add to queue', icon: <ListPlus size={20} color={colors.ink} />, onPress: run(() => queue(song)) },
    {
      key: 'like',
      label: isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs',
      icon: <Heart size={20} color={isLiked ? colors.accent : colors.ink} fill={isLiked ? colors.accent : 'transparent'} />,
      onPress: run(() => like(song)),
    },
    { key: 'playlist', label: 'Add to playlist', icon: <CirclePlus size={20} color={colors.ink} />, onPress: () => setAddOpen(true) },
    { key: 'radio', label: 'Start song radio', icon: <Radio size={20} color={colors.ink} />, onPress: run(() => void startRadio(song)) },
  ];

  return (
    <>
      <Sheet visible={visible && !addOpen} onClose={onClose}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.base, paddingBottom: spacing.sm }}>
          <Artwork uri={song.thumbnail} size={48} radius={8} />
          <View style={{ flex: 1 }}>
            <Text variant="titleSm" numberOfLines={1}>
              {song.title}
            </Text>
            <Text variant="bodySm" color="body" numberOfLines={1}>
              {song.artist}
            </Text>
          </View>
        </View>
        <View style={{ height: 1, backgroundColor: colors.hairline, marginBottom: spacing.xs }} />
        <ScrollView>
          {rows.map((r) => (
            <Pressable
              key={r.key}
              accessibilityRole="button"
              accessibilityLabel={r.label}
              onPress={r.onPress}
              style={(s) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.base,
                paddingHorizontal: spacing.base,
                paddingVertical: 14,
                opacity: s.pressed ? 0.6 : 1,
              })}>
              {r.icon}
              <Text variant="titleSm">{r.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </Sheet>

      <AddToPlaylistDialog
        visible={addOpen}
        song={song}
        onClose={() => {
          setAddOpen(false);
          onClose();
        }}
      />
    </>
  );
}

export default SongMenu;
