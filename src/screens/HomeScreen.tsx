/**
 * HomeScreen - the Witkin landing feed (Figma "Home Page"). A profile avatar,
 * two vertically-offset feature cards (a "Time Spent Listening" stat tile + a
 * vinyl feature tile), and a "History" list of recently-played tracks.
 *
 * The vinyl card's menu opens a dialog to paste a YouTube link and play it as audio.
 * All data + actions come from the logic layer (player / studio stores,
 * useSongActions, catalog seeds, the persisted listening store).
 */

import SvgGear from '@/assets/gear.svg';
import { router, type Href } from 'expo-router';
import { Clock, EllipsisVertical, Users } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Squircle } from '@/components/ui/Squircle';
import { Screen } from '@/components/layout/Screen';
import { Artwork } from '@/components/ui/Artwork';
import { HeaderActionButton } from '@/components/ui/Button';
import { HomeDiscovery } from '@/components/ui/HomeDiscovery';
import { PasteYouTubeLinkDialog } from '@/components/ui/PasteYouTubeLinkDialog';
import { PressableScale } from '@/components/ui/PressableScale';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { useDownloadStore } from '@/store/downloadStore';
import { useListeningStore } from '@/store/listeningStore';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import type { Song } from '@/types';

export function HomeScreen() {
  const { play } = useSongActions();
  const recents = usePlayerStore((s) => s.recentlyPlayed);
  const profile = useStudioStore((s) => s.profile);
  const totalSeconds = useListeningStore((s) => s.totalSeconds);
  const downloadProgress = useDownloadStore((s) => s.overallProgress());

  const [linkOpen, setLinkOpen] = useState(false);

  // Home keeps the latest three; the rest are on the history page.
  const latest = recents.slice(0, 3);
  const heroSong: Song | undefined = recents[0];

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);

  return (
    <Screen padded={false}>
      <View style={{ marginHorizontal: spacing.base }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: spacing.xl,
          }}>
          <ProfileProgress progress={downloadProgress} label={profile.username}>
            <Text variant="displaySm" color="onDark" style={{ textAlignVertical: 'center' }}>
              {profile.avatarSeed}
            </Text>
          </ProfileProgress>

          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <HeaderActionButton label="Jam: listen together" onPress={() => router.navigate('/jam' as Href)}>
              <Users size={22} color={colors.body} strokeWidth={1.5} />
            </HeaderActionButton>
            <HeaderActionButton label="Open settings" onPress={() => router.navigate('/studio')}>
              <SvgGear color={colors.body} width={22} height={22} />
            </HeaderActionButton>
          </View>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.sm,
            marginBottom: spacing.xl,
          }}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`Time spent listening: ${minutes} minutes ${seconds} seconds. Open listening stats`}
            onPress={() => router.navigate('/stats')}
            style={{ flex: 1 }}>
            <StatCard minutes={minutes} seconds={seconds} />
          </PressableScale>
          <FeatureCard song={heroSong} onPress={() => (heroSong ? play(heroSong, recents) : setLinkOpen(true))} onMenu={() => setLinkOpen(true)} />
        </View>

        {latest.length > 0 ? (
          <View style={{ marginTop: spacing.lg }}>
            <SectionHeader
              title="History"
              actionLabel={recents.length > latest.length ? 'See more' : undefined}
              onAction={() => router.navigate('/history')}
            />
          </View>
        ) : null}
      </View>

      {latest.map((s) => (
        <SongRow key={s.id} song={s} context={recents} />
      ))}

      <HomeDiscovery />

      <PasteYouTubeLinkDialog visible={linkOpen} onClose={() => setLinkOpen(false)} />
    </Screen>
  );
}

function ProfileProgress({ progress, label, children }: { progress: number; label: string; children: React.ReactNode }) {
  const size = 56;
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const shown = Math.max(0, Math.min(1, progress));

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`${label}. Download progress ${Math.round(shown * 100)} percent`}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.hairlineStrong}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.accent}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - shown)}
          strokeLinecap="round"
          rotation="-90"
          originX={size / 2}
          originY={size / 2}
        />
      </Svg>
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: colors.canvasDeep,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {children}
      </View>
    </View>
  );
}

function StatCard({ minutes, seconds }: { minutes: number; seconds: number }) {
  return (
    <Squircle
      style={{
        minHeight: 190,
        borderRadius: rounded.feature,
        backgroundColor: colors.surfaceCard,
        borderWidth: 0.5,
        borderColor: colors.hairlineStrong,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.lg,
        justifyContent: 'space-between',
        ...shadows.card,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <Text variant="caption" color="body" numberOfLines={2} ellipsizeMode="tail" style={{ textAlignVertical: 'center' }}>
          Time Spent{'\n'}Listening
        </Text>
        <Clock size={17} color={colors.ink} />
      </View>

      <View>
        <StatLine value={minutes} unit="M" />
        <View style={{ height: 1, backgroundColor: colors.hairlineStrong, marginVertical: 5 }} />
        <StatLine value={seconds} unit="S" />
      </View>
    </Squircle>
  );
}

function StatLine({ value, unit }: { value: number; unit: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
      <Text variant="displayMd" color="ink" numberOfLines={1} ellipsizeMode="tail" style={{ fontVariant: ['tabular-nums'], textAlignVertical: 'center' }}>
        {value}
      </Text>
      <Text variant="displaySm" color="ink" numberOfLines={1} ellipsizeMode="tail" style={{ textAlignVertical: 'center' }}>
        {unit}
      </Text>
    </View>
  );
}

function FeatureCard({ song, onPress, onMenu }: { song?: Song; onPress: () => void; onMenu: () => void }) {
  return (
    <Squircle
      style={{
        width: 120,
        flexShrink: 0,
        minHeight: 190,
        borderRadius: rounded.feature,
        backgroundColor: colors.surfaceCard,
        borderWidth: 0.5,
        borderColor: colors.hairlineStrong,
        padding: spacing.base,
        justifyContent: 'space-between',
        ...shadows.card,
      }}>
      <PressableScale accessibilityRole="button" accessibilityLabel={song?.title ?? 'Play from YouTube link'} onPress={onPress} style={{ alignItems: 'center' }}>
        <Artwork uri={song?.thumbnail ?? ''} size={90} />
      </PressableScale>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text
          variant="caption"
          color="ink"
          numberOfLines={1}
          ellipsizeMode="tail"
          style={{ flex: 1, minWidth: 0, paddingRight: spacing.xs, textAlignVertical: 'center' }}>
          {song?.artist ?? 'Paste link'}
        </Text>
        <PressableScale accessibilityRole="button" accessibilityLabel="Play from YouTube link" hitSlop={10} onPress={onMenu}>
          <EllipsisVertical size={20} color={colors.ink} />
        </PressableScale>
      </View>
    </Squircle>
  );
}

export default HomeScreen;