/**
 * MiniPlayer — the persistent now-playing bar. Floats above the tab bar on
 * mobile; spans the bottom on wide screens. Tap the track to open Now Playing.
 */

import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Pause, Play, SkipForward, ListMusic } from 'lucide-react-native';

import { Artwork } from '@/components/ui/Artwork';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { IconButton } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { usePlayerStore } from '@/store/playerStore';

export interface MiniPlayerProps {
  /** wide = full-width bottom bar; narrow = floating pill. */
  wide?: boolean;
}

export function MiniPlayer({ wide }: MiniPlayerProps) {
  const song = usePlayerStore((s) => s.currentSong());
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const position = usePlayerStore((s) => s.position);
  const duration = usePlayerStore((s) => s.duration);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const seekTo = usePlayerStore((s) => s.seekTo);

  if (!song) return null;
  const progress = duration > 0 ? position / duration : 0;

  return (
    <GlassSurface
      radius={wide ? 0 : rounded.lg}
      tint="strong"
      style={{
        marginHorizontal: wide ? 0 : spacing.base,
        marginBottom: wide ? 0 : spacing.xs,
        borderWidth: wide ? 0 : 1,
        borderTopWidth: 1,
      }}>
      <ProgressBar progress={progress} onSeek={(f) => seekTo(f * duration)} height={3} color={colors.accent} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open now playing"
          onPress={() => router.navigate('/now-playing')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 }}>
          <Artwork uri={song.thumbnail} size={48} radius={8} />
          <View style={{ flex: 1 }}>
            <Text variant="titleSm" numberOfLines={1}>
              {song.title}
            </Text>
            <Text variant="bodySm" color="body" numberOfLines={1}>
              {song.artist}
            </Text>
          </View>
        </Pressable>

        <IconButton label="Queue" onPress={() => router.navigate('/queue')}>
          <ListMusic size={20} color={colors.body} />
        </IconButton>
        <IconButton label={isPlaying ? 'Pause' : 'Play'} onPress={togglePlay}>
          {isPlaying ? <Pause size={24} color={colors.ink} fill={colors.ink} /> : <Play size={24} color={colors.ink} fill={colors.ink} />}
        </IconButton>
        <IconButton label="Next" onPress={next}>
          <SkipForward size={22} color={colors.ink} fill={colors.ink} />
        </IconButton>
      </View>
    </GlassSurface>
  );
}

export default MiniPlayer;
