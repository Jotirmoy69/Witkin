/**
 * SongMenu - context menu (fixed spacing + improved layout)
 */

import {
  CheckCircle2,
  Disc3,
  Download,
  EllipsisVertical,
  ListPlus,
  LoaderCircle,
  Moon,
  Music2,
  Play,
  Radio,
  Share2,
  SkipForward,
  UserRound,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View, type PressableStateCallbackType } from 'react-native';

import { SleepTimerPanel, sleepTimerAvailable, useSleepLabel } from '@/components/player/SleepTimer';
import { Squircle } from '@/components/ui/Squircle';
import { AddToPlaylistPanel } from '@/components/ui/AddToPlaylistPanel';
import { HeartPop } from '@/components/ui/HeartPop';
import { Artwork } from '@/components/ui/Artwork';
import { ScrollFade } from '@/components/ui/ScrollFade';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { useBrowseLinks } from '@/hooks/useBrowseLinks';
import { colors, rounded, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { shareSong } from '@/lib/shareSong';
import { useDownloadStore } from '@/store/downloadStore';
import { useLikesStore } from '@/store/likesStore';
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
  const { openArtist, openAlbum } = useBrowseLinks();
  const [addOpen, setAddOpen] = useState(false);
  const [sleepOpen, setSleepOpen] = useState(false);
  const sleepLabel = useSleepLabel(visible);
  const liked = useLikesStore((s) => s.songs.some((item) => item.id === song?.id));
  const toggleLike = useLikesStore((s) => s.toggleSong);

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
    setSleepOpen(false);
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
      // Stays open, so the heart can be seen to fill.
      key: 'like',
      label: liked ? 'Remove from Liked' : 'Like',
      icon: <HeartPop key={song.id} liked={liked} size={20} color={colors.onDark} />,
      onPress: () => toggleLike(song),
    },
    {
      key: 'playlist',
      label: 'Add to Playlist',
      icon: <ListPlus size={20} color={colors.onDark} />,
      onPress: () => setAddOpen(true),
    },
    {
      key: 'artist',
      label: 'Go to Artist',
      icon: <UserRound size={20} color={colors.onDark} />,
      onPress: run(() => openArtist(song)),
    },
    {
      key: 'album',
      label: 'Go to Album',
      icon: <Disc3 size={20} color={colors.onDark} />,
      onPress: run(() => openAlbum(song)),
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
    {
      // Closes afterwards: iOS would drop the share sheet if this one closed under it.
      key: 'share',
      label: 'Share',
      icon: <Share2 size={20} color={colors.onDark} />,
      onPress: () => void shareSong(song).then(onClose),
    },
  ];

  if (sleepTimerAvailable) {
    rows.push({
      key: 'sleep',
      label: sleepLabel ? `Sleep Timer · ${sleepLabel}` : 'Sleep Timer',
      icon: <Moon size={20} color={colors.onDark} />,
      onPress: () => setSleepOpen(true),
    });
  }

  // A file already on the phone has no page, link or radio, and nothing to download.
  const shown =
    song.source === 'local' ? rows.filter((r) => !['artist', 'album', 'download', 'radio', 'share'].includes(r.key)) : rows;

  return (
    <Sheet
      visible={visible}
      onClose={() => {
        setAddOpen(false);
        setSleepOpen(false);
        onClose();
      }}
      tone="dark"
    >
      {sleepOpen ? (
        <SleepTimerPanel onBack={() => setSleepOpen(false)} onDone={closeAll} />
      ) : addOpen ? (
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

          <ScrollFade color={colors.canvasDeep}>
            {(fade) => (
              <ScrollView
                {...fade}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: spacing.lg }}
              >
                {shown.map((r) => (
                  <Pressable
                    key={r.key}
                    accessibilityRole="button"
                    accessibilityLabel={r.label}
                    onPress={r.onPress}
                    style={({ pressed, hovered }: PressableStateCallbackType & { hovered?: boolean }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.sm,
                      paddingVertical: spacing.sm,
                      paddingHorizontal: spacing.lg,
                      backgroundColor: pressed || hovered ? colors.surfaceDarkElevated : 'transparent',
                    })}
                  >
                    {r.icon}
                    <Text variant="titleSm" color="onDark">
                      {r.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </ScrollFade>
        </>
      )}
    </Sheet>
  );
}

export default SongMenu;