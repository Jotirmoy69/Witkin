/**
 * SongMenu — context menu (fixed spacing + improved layout)
 */

import {
  EllipsisVertical,
  Heart,
  ListPlus,
  Music2,
  Play,
  Radio,
  SkipForward,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { AddToPlaylistDialog } from '@/components/ui/AddToPlaylistDialog';
import { Artwork } from '@/components/ui/Artwork';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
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
  const [addOpen, setAddOpen] = useState(false);
  const [activeSong, setActiveSong] = useState<Song | null>(null);

  useEffect(() => {
    if (visible && song) setActiveSong(song);
  }, [visible, song]);

  const menuSong = activeSong ?? song;

  const isLiked = useLibraryStore((s) =>
    menuSong ? s.isLiked(menuSong.id) : false
  );

  if (!menuSong) return null;

  const run = (fn: () => void) => () => {
    fn();
    onClose();
  };

  const rows: Row[] = [
    {
      key: 'play',
      label: 'Play Now',
      icon: <Play size={20} color={colors.onDark} fill={colors.onDark} />,
      onPress: run(() => play(menuSong)),
    },
    {
      key: 'next',
      label: 'Play Next',
      icon: <SkipForward size={20} color={colors.onDark} fill={colors.onDark} />,
      onPress: run(() => playNext(menuSong)),
    },
    {
      key: 'queue',
      label: 'Add to Queue',
      icon: <Music2 size={20} color={colors.onDark} />,
      onPress: run(() => queue(menuSong)),
    },
    {
      key: 'like',
      label: isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs',
      icon: (
        <Heart
          size={20}
          color={colors.onDark}
          fill={isLiked ? colors.onDark : 'transparent'}
        />
      ),
      onPress: run(() => like(menuSong)),
    },
    {
      key: 'playlist',
      label: 'Add to Playlist',
      icon: <ListPlus size={20} color={colors.onDark} />,
      onPress: () => setAddOpen(true),
    },
    {
      key: 'radio',
      label: 'Start Song Radio',
      icon: <Radio size={20} color={colors.onDark} />,
      onPress: run(() => void startRadio(menuSong)),
    },
  ];

  return (
    <>
      <Sheet visible={visible && !addOpen} onClose={onClose} tone="dark">
        {/* Header */}
        <View
          style={{
            paddingHorizontal: spacing.base,
            paddingTop: spacing.sm,
            marginBottom: spacing.sm,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              backgroundColor: colors.surfaceCard,
              borderRadius: rounded.card,
              borderWidth: 0.5,
              borderColor: colors.hairlineStrong,
              paddingHorizontal: spacing.base,
              paddingVertical: spacing.base,
            }}
          >
            <Artwork uri={menuSong.thumbnail} size={44} />

            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="titleSm" color="ink" numberOfLines={1}>
                {menuSong.title}
              </Text>
              <Text variant="caption" color="body" numberOfLines={1}>
                {menuSong.artist}
              </Text>
            </View>

            <EllipsisVertical size={20} color={colors.body} />
          </View>
        </View>

        {/* Menu */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: spacing.lg,
          }}
        >

          {rows.map((r) => (
            <Pressable
              key={r.key}
              accessibilityRole="button"
              accessibilityLabel={r.label}
              onPress={r.onPress}
            >



              <View style={{ flexDirection: 'row', borderRadius: 15, paddingVertical: 10, paddingHorizontal: 20,}}>
                <Text style={{ flexDirection: 'row',  borderRadius: 15,    }} variant="titleSm" color="onDark">
                  {r.icon}

                </Text>

                <Text style={{ flexDirection: 'row',  borderRadius: 15, paddingHorizontal: 10,  }} variant="titleSm" color="onDark">

                  {r.label}
                </Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </Sheet>

      <AddToPlaylistDialog
        visible={addOpen}
        song={menuSong}
        onClose={() => {
          setAddOpen(false);
          onClose();
        }}
      />
    </>
  );
}

export default SongMenu;