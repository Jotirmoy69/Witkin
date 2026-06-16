/**
 * HomeScreen — the Witkin landing feed (Figma "Home Page"). A profile avatar,
 * two vertically-offset feature cards (a "Time Spent Listening" stat tile + a
 * vinyl feature tile), and a "History" list of recently-played tracks.
 *
 * The vinyl card's ⋮ opens a dialog to paste a YouTube link and play it as audio.
 * All data + actions come from the untouched logic layer (player / studio stores,
 * useSongActions, catalog seeds, the persisted listening store).
 */

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Clock, EllipsisVertical, SlidersHorizontal } from 'lucide-react-native';

import { Screen } from '@/components/layout/Screen';
import { Artwork } from '@/components/ui/Artwork';
import { HeaderActionButton } from '@/components/ui/Button';
import { PasteYouTubeLinkDialog } from '@/components/ui/PasteYouTubeLinkDialog';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, spacing } from '@/design/tokens';
import { recentlyPlayed as seedRecent } from '@/data/catalog';
import { useSongActions } from '@/hooks/useSongActions';
import { useListeningStore } from '@/store/listeningStore';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import type { Song } from '@/types';

export function HomeScreen() {
  const { play } = useSongActions();
  const recents = usePlayerStore((s) => s.recentlyPlayed);
  const profile = useStudioStore((s) => s.profile);
  const totalSeconds = useListeningStore((s) => s.totalSeconds);

  const [linkOpen, setLinkOpen] = useState(false);

  const recentRow = recents.length > 0 ? recents : seedRecent;
  const visibleRecent = recentRow.slice(0, 5);
  const heroSong = recentRow[0] ?? seedRecent[0];

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xl }}>
          <View
            accessibilityRole="image"
            accessibilityLabel={profile.username}
            style={{
              width: 64,
              height: 64,
              borderRadius: rounded.full,
              backgroundColor: colors.canvasDeep,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text variant="displaySm" color="onDark">
              {profile.avatarSeed}
            </Text>
          </View>

          <HeaderActionButton label="Open settings" onPress={() => router.navigate('/studio')}>
            <SlidersHorizontal size={22} color={colors.body} />
          </HeaderActionButton>
        </View>

        {/* Feature cards — left (stat) is taller; both share a bottom edge. */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: spacing.xl }}>
          <StatCard minutes={minutes} seconds={seconds} />
          <FeatureCard song={heroSong} onPress={() => play(heroSong, recentRow)} onMenu={() => setLinkOpen(true)} />
        </View>

        <Text variant="displaySm" style={{ marginBottom: spacing.sm }}>
          History
        </Text>
      </View>

      {visibleRecent.map((s) => (
        <SongRow key={s.id} song={s} context={visibleRecent} />
      ))}

      <PasteYouTubeLinkDialog visible={linkOpen} onClose={() => setLinkOpen(false)} />
    </Screen>
  );
}

/** "Time Spent Listening" tile — two stacked figures (minutes / seconds). */
function StatCard({ minutes, seconds }: { minutes: number; seconds: number }) {
  return (
    <View
      style={{
        flex: 1,
        minHeight: 176,
        borderRadius: rounded.feature,
        backgroundColor: colors.surfaceCard,
        borderWidth: 0.5,
        borderColor: colors.hairlineStrong,
        padding: 14,
        justifyContent: 'space-between',
        ...shadows.card,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <Text variant="caption" color="body">
          Time Spent{'\n'}Listening
        </Text>
        <Clock size={17} color={colors.ink} />
      </View>

      <View>
        <StatLine value={minutes} unit="M" />
        <View style={{ height: 1, backgroundColor: colors.hairlineStrong, marginVertical: 5 }} />
        <StatLine value={seconds} unit="S" />
      </View>
    </View>
  );
}

function StatLine({ value, unit }: { value: number; unit: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
      <Text variant="displayMd" color="ink" style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      <Text variant="displaySm" color="ink">
        {unit}
      </Text>
    </View>
  );
}

/** Vinyl feature tile — large disk, artist label + a ⋮ that opens the dialog. */
function FeatureCard({ song, onPress, onMenu }: { song: Song; onPress: () => void; onMenu: () => void }) {
  return (
    <View
      style={{
        flex: 1,
        marginTop: 20,
        minHeight: 176,
        borderRadius: rounded.feature,
        backgroundColor: colors.surfaceCard,
        borderWidth: 0.5,
        borderColor: colors.hairlineStrong,
        padding: 14,
        justifyContent: 'space-between',
        ...shadows.card,
      }}>
      <Pressable accessibilityRole="button" accessibilityLabel={song.title} onPress={onPress} style={{ alignItems: 'center', marginTop: 2 }}>
        <Artwork uri={song.thumbnail} size={90} />
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
        <Text
          variant="caption"
          color="ink"
          numberOfLines={1}
          ellipsizeMode="tail"
          style={{ flex: 1, minWidth: 0, paddingRight: spacing.xs, flexShrink: 1 }}>
          {song.artist}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Play from YouTube link" hitSlop={10} onPress={onMenu}>
          <EllipsisVertical size={18} color={colors.ink} />
        </Pressable>
      </View>
    </View>
  );
}

export default HomeScreen;
