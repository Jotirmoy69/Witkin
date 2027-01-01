/** MissingSongs — what an import could not find: greyed out, and not part of the playlist. */

import { useState } from 'react';
import { View } from 'react-native';

import { toSong } from '@/api/youtube';
import { Button } from '@/components/ui/Button';
import { Squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { findSongs } from '@/sources/playlistImport';
import { useLibraryStore } from '@/store/libraryStore';
import { toast } from '@/store/toastStore';
import type { MissingSong } from '@/types';

export function MissingSongs({ playlistId, songs }: { playlistId: string; songs: MissingSong[] }) {
  const { fillMissing, clearMissing } = useLibraryStore.getState();
  const [progress, setProgress] = useState<string | null>(null);

  const again = async () => {
    setProgress('Finding…');
    try {
      const { matches } = await findSongs(songs, (done, total) => setProgress(`Finding ${done} of ${total}`));
      const found = matches.flatMap((track) => (track ? [toSong(track)] : []));
      if (!fillMissing(playlistId, found, songs.filter((_, i) => !matches[i]))) return;
      if (found.length) toast.info(`Added ${found.length} ${found.length === 1 ? 'song' : 'songs'}.`);
      else toast.info('Still not found. Try again later.');
    } catch {
      toast.error('Could not search. Check your connection.');
    } finally {
      setProgress(null);
    }
  };

  return (
    <View style={{ marginTop: spacing.lg, gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.base }}>
        <Text variant="titleSm" color="muted" accessibilityRole="header" style={{ flex: 1 }}>
          {`Not found (${songs.length})`}
        </Text>
        <Button label={progress ?? 'Find again'} variant="secondary" disabled={progress !== null} onPress={() => void again()} />
        {progress === null ? <Button label="Clear" variant="ghost" onPress={() => clearMissing(playlistId)} /> : null}
      </View>
      {songs.map((song, i) => (
        <Squircle
          key={`${song.title}-${i}`}
          accessibilityLabel={`${song.title} by ${song.artist}, not available`}
          style={{
            marginHorizontal: spacing.base,
            paddingHorizontal: spacing.base,
            paddingVertical: spacing.sm,
            borderRadius: rounded.mini,
            backgroundColor: colors.surfaceStrong,
            opacity: 0.5,
          }}>
          <Text variant="titleSm" color="muted" numberOfLines={1}>
            {song.title}
          </Text>
          <Text variant="caption" color="muted" numberOfLines={1}>
            {song.artist}
          </Text>
        </Squircle>
      ))}
    </View>
  );
}
