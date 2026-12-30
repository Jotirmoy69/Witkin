/**
 * SongMenu - context menu (fixed spacing + improved layout)
 */

import {
  CheckCircle2,
  Download,
  EllipsisVertical,
  ListPlus,
  LoaderCircle,
  Music2,
  Play,
  Radio,
  SkipForward,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Squircle } from '@/components/ui/Squircle';
import { AddToPlaylistPanel } from '@/components/ui/AddToPlaylistPanel';
import { Artwork } from '@/components/ui/Artwork';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { useDownloadStore } from '@/store/downloadStore';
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
  const { play, playNext, queue, startRadio } = useSongActions();
  const downloadSong = useDownloadStore((s) => s.downloadSong);
  // Selects the status itself, so the label updates when a download finishes.
  const downloadStatus = useDownloadStore((s) => (song ? s.getSongStatus(song) : 'idle'));
  const [addOpen, setAddOpen] = useState(false);

  if (!song) return null;

  const downloadLabel =
    downloadStatus === 'downloaded' ? 'Downloaded' : downloadStatus === 'downloading' ? 'Downloading...' : 'Download';
  const downloadIcon =
    downloadStatus === 'downloaded' ? (
      <CheckCircle2 size={20} color={colors.onDark} />
    ) : downloadStatus === 'downloading' ? (
      <LoaderCircle size={20} color={colors.onDark} />
    ) : (
      <Download size={20} color={colors.onDark} />
    );

  const run = (fn: () => void) => () => {
    fn();
    onClose();
  };

  const closeAll = () => {
    setAddOpen(false);
    onClose();
  };

  const rows: Row[] = [
    {
      key: 'play',
      label: 'Play Now',
      icon: <Play size={20} color={colors.onDark} fill={colors.onDark} />,
      onPress: run(() => play(song)),
    },
    {
      key: 'next',
      label: 'Play Next',
      icon: <SkipForward size={20} color={colors.onDark} fill={colors.onDark} />,
      onPress: run(() => playNext(song)),
    },
    {
      key: 'queue',
      label: 'Add to Queue',
      icon: <Music2 size={20} color={colors.onDark} />,
      onPress: run(() => queue(song)),
    },
    {
      key: 'playlist',
      label: 'Add to Playlist',
      icon: <ListPlus size={20} color={colors.onDark} />,
      onPress: () => setAddOpen(true),
    },
    {
      key: 'download',
      label: downloadLabel,
      icon: downloadIcon,
      onPress: run(() => {
        if (downloadStatus === 'idle') void downloadSong(song);
      }),
    },
    {
      key: 'radio',
      label: 'Start Song Radio',
      icon: <Radio size={20} color={colors.onDark} />,
      onPress: run(() => void startRadio(song)),
    },
  ];

  return (
    <Sheet
      visible={visible}
      onClose={() => {
        setAddOpen(false);
        onClose();
      }}
      tone="dark"
    >
      {addOpen ? (
        <AddToPlaylistPanel song={song} onBack={() => setAddOpen(false)} onDone={closeAll} />
      ) : (
        <>
          <View
            style={{
              paddingHorizontal: spacing.base,
              paddingTop: spacing.sm,
              marginBottom: spacing.sm,
            }}
          >
            <Squircle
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
              <Artwork uri={song.thumbnail} size={44} />

              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="titleSm" color="ink" numberOfLines={1}>
                  {song.title}
                </Text>
                <Text variant="caption" color="body" numberOfLines={1}>
                  {song.artist}
                </Text>
              </View>

              <EllipsisVertical size={20} color={colors.body} />
            </Squircle>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: spacing.lg }}
          >
            {rows.map((r) => (
              <Pressable
                key={r.key}
                accessibilityRole="button"
                accessibilityLabel={r.label}
                onPress={r.onPress}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.sm,
                  paddingVertical: spacing.sm,
                  paddingHorizontal: spacing.lg,
                  backgroundColor: pressed ? colors.surfaceDarkElevated : 'transparent',
                })}
              >
                {r.icon}
                <Text variant="titleSm" color="onDark">
                  {r.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}
    </Sheet>
  );
}

export default SongMenu;