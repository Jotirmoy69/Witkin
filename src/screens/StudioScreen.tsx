/**
 * StudioScreen — settings: your name, covers or vinyl, playback speed, Autoplay,
 * audio quality and playlist import.
 */

import { router } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Squircle, SquircleInput } from '@/components/ui/Squircle';
import { Screen } from '@/components/layout/Screen';
import { Button, HeaderActionButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EqualizerSettings } from '@/components/ui/EqualizerSettings';
import { ImportPlaylistDialog } from '@/components/ui/ImportPlaylistDialog';
import { QualitySettings } from '@/components/ui/QualitySettings';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SettingRow } from '@/components/ui/SettingRow';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { installedVersion } from '@/lib/appUpdate';
import type { ImportKind } from '@/sources/playlistImport';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import { useUpdateStore } from '@/store/updateStore';

const RATES = [0.75, 1, 1.25, 1.5];

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: spacing.xl }}>
      <SectionHeader title={title} subtitle={subtitle} />
      <Squircle
        style={{
          backgroundColor: colors.surfaceCard,
          borderRadius: rounded.lg,
          borderWidth: 1,
          borderColor: colors.hairline,
          paddingHorizontal: spacing.base,
          paddingVertical: spacing.xs,
        }}>
        {children}
      </Squircle>
    </View>
  );
}

function ChipRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingVertical: spacing.sm }}>{children}</View>;
}

function ImportRow({ label, description, onPress }: { label: string; description: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.sm,
        opacity: pressed ? 0.6 : 1,
      })}>
      <View style={{ flex: 1 }}>
        <Text variant="titleSm">{label}</Text>
        <Text variant="bodySm" color="body">
          {description}
        </Text>
      </View>
      <ChevronRight size={20} color={colors.muted} />
    </Pressable>
  );
}

export function StudioScreen() {
  const profile = useStudioStore((s) => s.profile);
  const autoplay = useStudioStore((s) => s.settings.autoplay);
  const updateProfile = useStudioStore((s) => s.updateProfile);
  const toggleAutoplay = useStudioStore((s) => s.toggleAutoplay);
  const showPoster = useStudioStore((s) => s.settings.showPoster);
  const togglePoster = useStudioStore((s) => s.togglePoster);
  const playbackRate = usePlayerStore((s) => s.playbackRate);
  const setPlaybackRate = usePlayerStore((s) => s.setPlaybackRate);

  const checking = useUpdateStore((s) => s.checking);
  const checkForUpdate = useUpdateStore((s) => s.check);

  const [username, setUsername] = useState(profile.username);
  const [importing, setImporting] = useState<ImportKind | null>(null);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
        <HeaderActionButton label="Back" onPress={() => router.navigate('/')}>
          <ChevronLeft size={22} color={colors.body} />
        </HeaderActionButton>
        <Text variant="displayLg">Studio</Text>
      </View>

      <Section title="Profile">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.base, paddingVertical: spacing.sm }}>
          <View style={{ width: 56, height: 56, borderRadius: rounded.full, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="titleMd" color="onDark">{profile.avatarSeed}</Text>
          </View>
          <Text variant="titleMd" style={{ flex: 1 }} numberOfLines={1}>
            {profile.username}
          </Text>
        </View>
        <View style={{ paddingVertical: spacing.sm, gap: 6 }}>
          <Text variant="captionUpper" color="muted">
            Username
          </Text>
          <SquircleInput
            value={username}
            onChangeText={setUsername}
            autoCorrect={false}
            style={{
              color: colors.ink,
              backgroundColor: colors.canvas,
              borderRadius: rounded.md,
              borderWidth: 1,
              borderColor: colors.hairline,
              paddingHorizontal: spacing.sm,
              paddingVertical: spacing.sm,
              fontFamily: fonts.interRegular,
              fontSize: 15,
            }}
          />
        </View>
        <Button label="Save profile" variant="secondary" onPress={() => updateProfile(username)} style={{ marginVertical: spacing.sm }} />
      </Section>

      <Section title="Listening">
        <ImportRow label="Listening stats" description="Your time, top songs and top artists" onPress={() => router.navigate('/stats')} />
      </Section>

      <Section title="Appearance">
        <SettingRow label="Toggle Poster" description="Show song covers instead of the vinyl disc" value={showPoster} onValueChange={togglePoster} />
      </Section>

      <Section title="Import">
        <ImportRow label="Import from Spotify" description="Copy a public playlist or album" onPress={() => setImporting('spotify')} />
        <ImportRow label="Import from YouTube playlist" description="Copy a public or unlisted playlist" onPress={() => setImporting('youtube')} />
      </Section>

      <Section title="Playback">
        <Text variant="captionUpper" color="muted" style={{ marginTop: spacing.sm }}>
          Speed
        </Text>
        <ChipRow>
          {RATES.map((r) => (
            <Chip key={r} label={`${r}×`} active={playbackRate === r} onPress={() => setPlaybackRate(r)} />
          ))}
        </ChipRow>
        <EqualizerSettings />
        <SettingRow label="Autoplay" description="Keep playing recommendations when the queue ends" value={autoplay} onValueChange={toggleAutoplay} />
      </Section>

      <Section title="Audio quality">
        <QualitySettings />
      </Section>

      {Platform.OS === 'android' ? (
        <Section title="Updates">
          <Text variant="bodySm" color="body" style={{ marginTop: spacing.sm }}>
            Version {installedVersion()}
          </Text>
          <Button
            label={checking ? 'Checking...' : 'Check for updates'}
            variant="secondary"
            onPress={() => void checkForUpdate(true)}
            style={{ marginVertical: spacing.sm }}
          />
        </Section>
      ) : null}

      <ImportPlaylistDialog kind={importing} onClose={() => setImporting(null)} />
    </Screen>
  );
}

export default StudioScreen;
