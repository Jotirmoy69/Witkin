/**
 * StudioScreen — settings: your name, covers or vinyl, playback speed, Autoplay.
 */

import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button, HeaderActionButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SettingRow } from '@/components/ui/SettingRow';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';

const RATES = [0.75, 1, 1.25, 1.5];

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: spacing.xl }}>
      <SectionHeader title={title} subtitle={subtitle} />
      <View
        style={{
          backgroundColor: colors.surfaceCard,
          borderRadius: rounded.lg,
          borderWidth: 1,
          borderColor: colors.hairline,
          paddingHorizontal: spacing.base,
          paddingVertical: spacing.xs,
        }}>
        {children}
      </View>
    </View>
  );
}

function ChipRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingVertical: spacing.sm }}>{children}</View>;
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

  const [username, setUsername] = useState(profile.username);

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
          <TextInput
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

      <Section title="Appearance">
        <SettingRow label="Toggle Poster" description="Show song covers instead of the vinyl disc" value={showPoster} onValueChange={togglePoster} />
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
        <SettingRow label="Autoplay" description="Keep playing recommendations when the queue ends" value={autoplay} onValueChange={toggleAutoplay} />
      </Section>

    </Screen>
  );
}

export default StudioScreen;
