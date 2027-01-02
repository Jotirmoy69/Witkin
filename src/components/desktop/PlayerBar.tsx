/** PlayerBar — the strip along the bottom: the song, the controls, and the sound. */

import { router, usePathname } from 'expo-router';
import { ListMusic, Maximize2, MicVocal, Minimize2, MonitorSpeaker, PanelRight, Volume, Volume1, Volume2, VolumeX } from 'lucide-react-native';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarButton } from '@/components/desktop/BarButton';
import { Scrubber } from '@/components/desktop/Scrubber';
import { SongCover } from '@/components/desktop/SongCover';
import { TextLink } from '@/components/desktop/TextLink';
import { Transport } from '@/components/desktop/Transport';
import { DevicesSheet } from '@/components/player/DevicesSheet';
import { onRightClick, touch } from '@/components/desktop/useHover';
import { LikeButton } from '@/components/ui/LikeButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { SongMenu } from '@/components/ui/SongMenu';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { setFullScreen } from '@/desktop/fullScreen';
import { SHELL } from '@/desktop/shell';
import { changeVolume, toggleMute, useVolume } from '@/desktop/volume';
import { useBrowseLinks } from '@/hooks/useBrowseLinks';
import { useAccountStore } from '@/store/accountStore';
import { useOutputStore } from '@/store/outputStore';
import { usePlayerStore } from '@/store/playerStore';
import { useShellStore, type PanelTab } from '@/store/shellStore';

const COVER = 56;

export function PlayerBar() {
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < SHELL.narrow;

  return (
    <View
      accessibilityLabel="Player"
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: SHELL.player + insets.bottom, paddingBottom: insets.bottom, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.base }}>
      <View style={{ flex: 3, minWidth: 0 }}>
        <Playing />
      </View>
      <View style={{ flex: 4, maxWidth: 680 }}>
        <Transport />
      </View>
      {/* A new view for each shape: Android keeps the old width when this one gains its `flex` on turning a tablet. */}
      <View key={narrow ? 'snug' : 'third'} style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: touch ? spacing.xs : 2 }, narrow ? { marginLeft: spacing.sm } : { flex: 3 }]}>
        <Sides />
      </View>
    </View>
  );
}

function Playing() {
  const song = usePlayerStore((s) => s.currentSong());
  const togglePanel = useShellStore((s) => s.togglePanel);
  const elsewhere = useOutputStore((s) => s.elsewhere);
  const { openArtist, openAlbum } = useBrowseLinks();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!song) {
    return (
      <Text variant="bodySm" color="muted">
        Pick a song to start listening
      </Text>
    );
  }

  return (
    <View {...onRightClick(() => setMenuOpen(true))} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <PressableScale accessibilityRole="button" accessibilityLabel="Now playing panel" onPress={() => togglePanel('song')} onLongPress={touch ? () => setMenuOpen(true) : undefined}>
        <SongCover id={song.id} uri={song.thumbnail} size={COVER} radius={rounded.sm} />
      </PressableScale>
      <Animated.View key={song.id} entering={FadeIn.duration(220)} style={{ flexShrink: 1, minWidth: 0, gap: 1 }}>
        <TextLink label={`Album of ${song.title}`} variant="titleSm" color="ink" onPress={() => openAlbum(song)}>
          {song.title}
        </TextLink>
        <TextLink label={`Go to ${song.artist}`} variant="caption" onPress={() => openArtist(song)}>
          {song.artist}
        </TextLink>
        {elsewhere ? (
          <Animated.View entering={FadeIn.duration(220)} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <MonitorSpeaker size={12} color={colors.ink} />
            <Text variant="caption" color="ink" numberOfLines={1} style={{ flexShrink: 1 }}>
              {`Playing on ${elsewhere.name}`}
            </Text>
          </Animated.View>
        ) : null}
      </Animated.View>
      <LikeButton song={song} size={18} />
      <SongMenu song={song} visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </View>
  );
}

function Sides() {
  const panel = useShellStore((s) => s.panel);
  const bigLyrics = useShellStore((s) => s.bigLyrics);
  const openTab = useShellStore((s) => s.togglePanel);
  const volume = useVolume();
  const signedIn = useAccountStore((s) => s.email !== null);
  const elsewhere = useOutputStore((s) => s.elsewhere);
  const [devicesOpen, setDevicesOpen] = useState(false);
  const hasSong = usePlayerStore((s) => s.currentSong() !== null);
  const full = usePathname() === '/now-playing';

  // The panels are under the full-size lyrics, so asking for one leaves them.
  const shown = bigLyrics ? null : panel;
  const togglePanel = (tab: PanelTab) => {
    if (!bigLyrics) return openTab(tab);
    setFullScreen(false);
    useShellStore.setState({ bigLyrics: false, panel: tab });
  };

  const Speaker = volume === 0 ? VolumeX : volume < 34 ? Volume : volume < 67 ? Volume1 : Volume2;
  const ink = (on: boolean) => (on ? colors.ink : colors.body);

  return (
    <>
      <BarButton label="Now playing" active={shown === 'song'} onPress={() => togglePanel('song')}>
        <PanelRight size={18} color={ink(shown === 'song')} />
      </BarButton>
      <BarButton
        label="Lyrics"
        active={bigLyrics}
        nudge={{ id: 'lyrics', icon: MicVocal }}
        disabled={!hasSong}
        onPress={() => {
          if (bigLyrics) setFullScreen(false);
          useShellStore.setState({ bigLyrics: !bigLyrics });
        }}>
        <MicVocal size={18} color={ink(bigLyrics)} />
      </BarButton>
      <BarButton label="Queue" active={shown === 'queue'} onPress={() => togglePanel('queue')}>
        <ListMusic size={18} color={ink(shown === 'queue')} />
      </BarButton>
      {signedIn ? (
        <BarButton label={elsewhere ? `Playing on ${elsewhere.name}` : 'Devices'} active={!!elsewhere} onPress={() => setDevicesOpen(true)}>
          <MonitorSpeaker size={18} color={ink(!!elsewhere)} />
        </BarButton>
      ) : null}
      <DevicesSheet visible={devicesOpen} onClose={() => setDevicesOpen(false)} />
      {/* A tablet has buttons for it on its side. */}
      {touch ? null : <>
      <BarButton label={volume === 0 ? 'Unmute' : 'Mute'} onPress={toggleMute}>
        <Speaker size={18} color={colors.body} />
      </BarButton>
      <View style={{ width: 100, marginHorizontal: spacing.xxs }}>
        <Scrubber label="Volume" value={volume / 100} onSlide={(v) => changeVolume(v * 100)} describe={(v) => `${Math.round(v * 100)}%`} />
      </View>
      </>}
      <BarButton
        label={full ? 'Close full view' : 'Open full view'}
        tipEnd
        disabled={!hasSong}
        onPress={() => {
          if (bigLyrics) setFullScreen(false);
          useShellStore.setState({ bigLyrics: false });
          if (full) router.back();
          else router.push('/now-playing');
        }}>
        {full ? <Minimize2 size={17} color={colors.ink} /> : <Maximize2 size={17} color={colors.body} />}
      </BarButton>
    </>
  );
}
