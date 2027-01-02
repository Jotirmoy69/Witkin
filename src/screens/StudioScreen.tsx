/**
 * StudioScreen — settings, laid out as grouped lists: profile, listening,
 * playback, audio quality, import, updates and account.
 */

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { router } from 'expo-router';
import { ChartColumn, ChevronLeft, Gauge, Image as ImageIcon, Infinity as InfinityIcon, Info, Lightbulb, ListMusic, Moon, RefreshCw, SquarePlay } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Squircle, SquircleInput } from '@/components/ui/Squircle';
import { Screen } from '@/components/layout/Screen';
import { switchTheme } from '@/components/layout/ThemeReveal';
import { Button, HeaderActionButton } from '@/components/ui/Button';
import { CommunitySettings } from '@/components/ui/CommunitySettings';
import { EqualizerSettings } from '@/components/ui/EqualizerSettings';
import { ImportPlaylistDialog } from '@/components/ui/ImportPlaylistDialog';
import { InstagramMark } from '@/components/ui/InstagramMark';
import { ProfilePhoto, useProfile } from '@/components/ui/ProfilePhoto';
import { QualitySettings } from '@/components/ui/QualitySettings';
import { Group, Row } from '@/components/ui/SettingsGroup';
import { Switch } from '@/components/ui/Switch';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { useDesktopLayout } from '@/hooks/useResponsive';
import { installedVersion, updatesAvailable } from '@/lib/appUpdate';
import { accountsAvailable } from '@/lib/supabase';
import { goToTab } from '@/lib/goToTab';
import { equalizerBands } from '@/store/equalizerStore';
import type { ImportKind } from '@/sources/playlistImport';
import { useAccountStore } from '@/store/accountStore';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import { useTipStore } from '@/store/tipStore';
import { useUpdateStore } from '@/store/updateStore';

const RATES = [0.75, 1, 1.25, 1.5];

// Flipping the theme redraws this page; it comes back where it was scrolled to.
let scrolledTo = 0;
// Where the theme switch was touched: the new theme opens out from there.
let touched = { x: 0, y: 0 };
// The page mounts when it is first opened, and after that only for a theme change.
let opened = false;
/** How many parts below the first screenful are drawn a frame apart. */
const LATER = 4;

export function StudioScreen() {
  const profile = useStudioStore((s) => s.profile);
  const autoplay = useStudioStore((s) => s.settings.autoplay);
  const updateProfile = useStudioStore((s) => s.updateProfile);
  const toggleAutoplay = useStudioStore((s) => s.toggleAutoplay);
  const showPoster = useStudioStore((s) => s.settings.showPoster);
  const togglePoster = useStudioStore((s) => s.togglePoster);
  const darkMode = useStudioStore((s) => s.settings.darkMode);
  const playbackRate = usePlayerStore((s) => s.playbackRate);
  const setPlaybackRate = usePlayerStore((s) => s.setPlaybackRate);

  const checking = useUpdateStore((s) => s.checking);
  const checkForUpdate = useUpdateStore((s) => s.check);

  const email = useAccountStore((s) => s.email);
  const busy = useAccountStore((s) => s.busy);
  const signIn = useAccountStore((s) => s.signIn);
  const signOut = useAccountStore((s) => s.signOut);

  const [username, setUsername] = useState(profile.username);
  const shown = useProfile();
  const roomy = useDesktopLayout();
  const tipShowing = useTipStore((s) => s.tip !== null);
  const [importing, setImporting] = useState<ImportKind | null>(null);

  // Drawing it all at once drops frames on a slow phone. What shows first comes first, and the
  // rest a part per frame while the page fades in. A theme change needs it whole, to scroll back.
  const [later, setLater] = useState(() => (opened ? LATER : 0));
  useEffect(() => {
    opened = true;
    if (later === LATER) return;
    const frame = requestAnimationFrame(() => setLater(later + 1));
    return () => cancelAnimationFrame(frame);
  }, [later]);

  return (
    <Screen
      scrollProps={{
        contentOffset: { x: 0, y: scrolledTo },
        scrollEventThrottle: 64,
        onScroll: (e) => {
          scrolledTo = e.nativeEvent.contentOffset.y;
        },
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
        <HeaderActionButton label="Back" onPress={() => goToTab('/')}>
          <ChevronLeft size={22} color={colors.body} />
        </HeaderActionButton>
        <Text variant="displayLg" style={{ flex: 1 }}>
          Studio
        </Text>
        {/* The desktop layout has one in its top bar. */}
        {roomy ? null : (
          <HeaderActionButton label="Show a tip" onPress={() => useTipStore.getState().tell(true)}>
            <Lightbulb size={21} color={tipShowing ? colors.ink : colors.body} />
          </HeaderActionButton>
        )}
      </View>

      <Squircle
        style={{
          backgroundColor: colors.surfaceCard,
          borderRadius: 22,
          padding: spacing.base,
          marginBottom: spacing.lg,
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.base }}>
          <ProfilePhoto size={60} background={colors.accent} />
          <View style={{ flex: 1 }}>
            <Text variant="titleMd" numberOfLines={1}>
              {shown.name}
            </Text>
            {email ? (
              <Text variant="bodySm" color="muted" numberOfLines={1}>
                {email}
              </Text>
            ) : null}
          </View>
        </View>
        {/* Signed in, the name comes from Google. */}
        {email ? null : (
          <View style={{ marginTop: spacing.sm, gap: spacing.sm }}>
            <SquircleInput
              accessibilityLabel="Username"
              value={username}
              onChangeText={setUsername}
              autoCorrect={false}
              style={{
                color: colors.ink,
                backgroundColor: colors.canvas,
                borderRadius: rounded.md,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.sm,
                fontFamily: fonts.interRegular,
                fontSize: 15,
                letterSpacing: -0.23,
              }}
            />
            <Button label="Save profile" variant="secondary" onPress={() => updateProfile(username)} />
          </View>
        )}
      </Squircle>

      <Group title="Your music">
        <Row icon={ChartColumn} label="Listening stats" onPress={() => router.navigate('/stats')} />
        <Row icon={ListMusic} label="Import from Spotify" onPress={() => setImporting('spotify')} />
        <Row icon={SquarePlay} label="Import from YouTube playlist" onPress={() => setImporting('youtube')} />
      </Group>

      <Group title="Appearance" footer="Toggle Poster shows song covers instead of the vinyl disc.">
        <Row icon={Moon} label="Dark mode" accessory={
          <View
            onTouchStart={(e) => {
              touched = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
            }}>
            <Switch value={darkMode} onValueChange={() => switchTheme(touched.x, touched.y)} label="Dark mode" />
          </View>
        } />
        <Row icon={ImageIcon} label="Toggle Poster" accessory={<Switch value={showPoster} onValueChange={togglePoster} label="Toggle Poster" />} />
      </Group>

      {later >= 1 ? (
        <Group title="Playback" footer="Autoplay keeps playing recommendations when the queue ends.">
          <Row icon={Gauge} label="Speed">
            <SegmentedControl options={RATES.map((r) => ({ id: r, label: `${r}×` }))} value={playbackRate} onChange={setPlaybackRate} />
          </Row>
          {equalizerBands ? <EqualizerSettings /> : null}
          <Row icon={InfinityIcon} label="Autoplay" accessory={<Switch value={autoplay} onValueChange={toggleAutoplay} label="Autoplay" />} />
        </Group>
      ) : null}

      {later >= 2 ? <QualitySettings /> : null}

      {updatesAvailable && later >= 3 ? (
        <Group title="Updates">
          <Row icon={Info} label="Version" value={installedVersion()} />
          <Row icon={RefreshCw} label={checking ? 'Checking...' : 'Check for updates'} onPress={() => void checkForUpdate(true)} />
        </Group>
      ) : null}

      {email && later >= 3 ? <CommunitySettings /> : null}

      {accountsAvailable && later >= 4 ? (
        <Group footer={email ? `Playlists and likes are saved to ${email}.` : 'Sign in to keep your playlists and likes on any phone.'}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy }}
            onPress={() => {
              if (!busy) void (email ? signOut() : signIn());
            }}
            style={({ pressed }) => ({ minHeight: 52, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
            <Text variant="titleSm" style={email ? { color: colors.semanticError } : undefined}>
              {busy ? 'Please wait...' : email ? 'Sign out' : 'Continue with Google'}
            </Text>
          </Pressable>
        </Group>
      ) : null}

      {later >= 4 ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Made by @wizard.sense AKA Jotirmoy, on Instagram"
          onPress={() => void Linking.openURL('https://www.instagram.com/wizard.sense/')}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 7,
            paddingVertical: spacing.base,
            opacity: pressed ? 0.5 : 1,
          })}>
          <InstagramMark color={colors.body} />
          <Text variant="bodySm" color="muted">
            Made by <Text variant="bodySm">@wizard.sense</Text> AKA Jotirmoy
          </Text>
        </Pressable>
      ) : null}

      <ImportPlaylistDialog kind={importing} onClose={() => setImporting(null)} />
    </Screen>
  );
}

export default StudioScreen;
