/**
 * StudioScreen — the control room. Profile, playback engine, audio settings,
 * discovery/premium features, devices, and notifications — every control wired
 * to studioStore / playerStore.
 */

import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Car, Check, Laptop, Smartphone, Speaker, Tablet } from 'lucide-react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SettingRow } from '@/components/ui/SettingRow';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { stats } from '@/data/musicLibrary';
import type { Device } from '@/data/musicLibrary';
import { useStudioStore, type AudioQuality, type EqualizerPreset } from '@/store/studioStore';

const RATES: (0.75 | 1 | 1.25 | 1.5)[] = [0.75, 1, 1.25, 1.5];
const QUALITIES: AudioQuality[] = ['Low', 'Normal', 'High', 'Very High', 'Lossless'];
const EQ: EqualizerPreset[] = ['Flat', 'Bass Boost', 'Treble Boost', 'Podcast', 'Vocal'];

const DEVICE_ICON = { phone: Smartphone, tablet: Tablet, laptop: Laptop, speaker: Speaker, car: Car } as const;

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
  const settings = useStudioStore((s) => s.settings);
  const devices = useStudioStore((s) => s.devices);
  const notifications = useStudioStore((s) => s.notifications);

  const updateProfile = useStudioStore((s) => s.updateProfile);
  const toggleSetting = useStudioStore((s) => s.toggleSetting);
  const setPlaybackRate = useStudioStore((s) => s.setPlaybackRate);
  const setQuality = useStudioStore((s) => s.setQuality);
  const setEqualizer = useStudioStore((s) => s.setEqualizer);
  const transferPlayback = useStudioStore((s) => s.transferPlayback);
  const toggleNotification = useStudioStore((s) => s.toggleNotification);

  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [youtubeApiKey, setYoutubeApiKey] = useState(profile.youtubeApiKey);

  return (
    <Screen>
      <Text variant="displayLg" style={{ marginBottom: spacing.lg }}>
        Studio
      </Text>

      {/* Profile */}
      <Section title="Profile">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.base, paddingVertical: spacing.sm }}>
          <View style={{ width: 56, height: 56, borderRadius: rounded.full, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="titleMd" color="onDark">{profile.avatarSeed}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="titleMd">{profile.username}</Text>
            <Text variant="bodySm" color="body">
              {profile.country}
            </Text>
          </View>
        </View>
        <Field label="Username" value={username} onChangeText={setUsername} />
        <Field label="Bio" value={bio} onChangeText={setBio} multiline />
        <Field
          label="YouTube API key"
          value={youtubeApiKey}
          onChangeText={setYoutubeApiKey}
          placeholder="AIza..."
          secureTextEntry
          helperText="Stored on this device only. Needed for YouTube search."
        />
        <SettingRow label="Public profile" description="Let others see your activity" value={profile.publicProfile} onValueChange={(v) => updateProfile({ publicProfile: v })} />
        <Button
          label="Save profile"
          variant="secondary"
          onPress={() => updateProfile({ username, bio, youtubeApiKey })}
          style={{ marginVertical: spacing.sm }}
        />
      </Section>

      {/* Playback */}
      <Section title="Playback engine" subtitle="Speed, quality, and EQ">
        <Text variant="captionUpper" color="muted" style={{ marginTop: spacing.sm }}>
          Speed
        </Text>
        <ChipRow>
          {RATES.map((r) => (
            <Chip key={r} label={`${r}×`} active={settings.playbackRate === r} onPress={() => setPlaybackRate(r)} />
          ))}
        </ChipRow>
        <Text variant="captionUpper" color="muted">
          Quality
        </Text>
        <ChipRow>
          {QUALITIES.map((q) => (
            <Chip key={q} label={q} active={settings.quality === q} onPress={() => setQuality(q)} />
          ))}
        </ChipRow>
        <Text variant="captionUpper" color="muted">
          Equalizer
        </Text>
        <ChipRow>
          {EQ.map((e) => (
            <Chip key={e} label={e} active={settings.equalizer === e} onPress={() => setEqualizer(e)} />
          ))}
        </ChipRow>
      </Section>

      {/* Audio */}
      <Section title="Audio">
        <SettingRow label="Crossfade" value={settings.crossfade} onValueChange={() => toggleSetting('crossfade')} />
        <SettingRow label="Gapless playback" value={settings.gapless} onValueChange={() => toggleSetting('gapless')} />
        <SettingRow label="Smart fade" value={settings.smartFade} onValueChange={() => toggleSetting('smartFade')} />
        <SettingRow label="Autoplay" description="Keep playing recommendations when the queue ends" value={settings.autoplay} onValueChange={() => toggleSetting('autoplay')} />
        <SettingRow label="Normalize volume" value={settings.normalizeVolume} onValueChange={() => toggleSetting('normalizeVolume')} />
        <SettingRow label="Mono audio" value={settings.monoAudio} onValueChange={() => toggleSetting('monoAudio')} />
        <SettingRow label="Spatial audio" value={settings.spatialAudio} onValueChange={() => toggleSetting('spatialAudio')} />
      </Section>

      {/* Discovery & Premium */}
      <Section title="Discovery & Premium">
        <SettingRow label="AI DJ" description="A guided mix narrated for you" value={settings.aiDj} onValueChange={() => toggleSetting('aiDj')} />
        <SettingRow label="Voice search" value={settings.voiceSearch} onValueChange={() => toggleSetting('voiceSearch')} />
        <SettingRow label="Mood playlists" value={settings.moodPlaylists} onValueChange={() => toggleSetting('moodPlaylists')} />
        <SettingRow label="Collaborative playlists" value={settings.collabPlaylists} onValueChange={() => toggleSetting('collabPlaylists')} />
        <SettingRow label="Shared listening" value={settings.sharedListening} onValueChange={() => toggleSetting('sharedListening')} />
        <SettingRow label="Downloads" value={settings.downloadsEnabled} onValueChange={() => toggleSetting('downloadsEnabled')} />
        <SettingRow label="Offline mode" value={settings.offlineMode} onValueChange={() => toggleSetting('offlineMode')} />
      </Section>

      {/* Devices */}
      <Section title="Devices" subtitle="Transfer playback">
        {devices.map((d) => (
          <DeviceRow key={d.id} device={d} onTransfer={() => transferPlayback(d.id)} />
        ))}
      </Section>

      {/* Notifications */}
      <Section title="Notifications">
        <SettingRow label="New releases" value={notifications.releases} onValueChange={() => toggleNotification('releases')} />
        <SettingRow label="Artist updates" value={notifications.artistUpdates} onValueChange={() => toggleNotification('artistUpdates')} />
        <SettingRow label="Playlist updates" value={notifications.playlistUpdates} onValueChange={() => toggleNotification('playlistUpdates')} />
        <SettingRow label="Download complete" value={notifications.downloadComplete} onValueChange={() => toggleNotification('downloadComplete')} />
      </Section>

      {/* Stats */}
      <Section title="Listening stats">
        <Stat label="Total listening time" value={stats.totalListeningTime} />
        <Stat label="Top artists" value={stats.topArtists.join(', ')} />
        <Stat label="Top songs" value={stats.topSongs.join(', ')} />
        <Text variant="bodySm" color="body" style={{ paddingVertical: spacing.sm }}>
          {stats.monthlyRecap}
        </Text>
      </Section>
    </Screen>
  );
}

function Field({
  label,
  value,
  onChangeText,
  multiline,
  secureTextEntry,
  placeholder,
  helperText,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  multiline?: boolean;
  secureTextEntry?: boolean;
  placeholder?: string;
  helperText?: string;
}) {
  return (
    <View style={{ paddingVertical: spacing.sm, gap: 6 }}>
      <Text variant="captionUpper" color="muted">
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        secureTextEntry={secureTextEntry}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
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
          minHeight: multiline ? 64 : undefined,
        }}
      />
      {helperText ? (
        <Text variant="caption" color="body">
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

function DeviceRow({ device, onTransfer }: { device: Device; onTransfer: () => void }) {
  const Icon = DEVICE_ICON[device.kind];
  const active = device.status === 'active';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Transfer to ${device.name}`}
      onPress={onTransfer}
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm }}>
      <Icon size={22} color={active ? colors.accent : colors.body} />
      <View style={{ flex: 1 }}>
        <Text variant="titleSm" color={active ? 'accent' : 'ink'}>
          {device.name}
        </Text>
        <Text variant="bodySm" color="body">
          {device.status === 'active' ? 'Now playing' : device.status === 'paused' ? 'Paused' : 'Available'}
        </Text>
      </View>
      {active ? <Check size={18} color={colors.accent} /> : null}
    </Pressable>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.base, paddingVertical: spacing.sm }}>
      <Text variant="bodySm" color="body">
        {label}
      </Text>
      <Text variant="titleSm" style={{ flex: 1, textAlign: 'right' }} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export default StudioScreen;
