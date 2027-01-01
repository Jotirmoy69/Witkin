/** BigLyrics — the words across the whole window, in the colours of the cover. The player stays below. */

import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { Ellipsis, Expand, PanelRight, Shrink, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarButton } from '@/components/desktop/BarButton';
import { Lyrics } from '@/components/player/LyricsSheet';
import { SongMenu } from '@/components/ui/SongMenu';
import { eased, springs, timings } from '@/design/motion';
import { colors, spacing } from '@/design/tokens';
import { desktop, isDesktop } from '@/desktop/bridge';
import { setFullScreen, useFullScreen } from '@/desktop/fullScreen';
import { clamp, desktopStyle, SHELL } from '@/desktop/shell';
import { useCoverColors } from '@/hooks/useCoverColors';
import { useShellStore } from '@/store/shellStore';
import type { Song } from '@/types';

const WHITE = '#ffffff';
const FILL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;
const HELD = desktopStyle({ WebkitAppRegion: 'no-drag' });

/** Comes up from the button that opens it, and goes back down the same way. */
function rise() {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 40 }] },
    animations: { opacity: withTiming(1, timings.fade), transform: [{ translateY: withSpring(0, springs.smooth) }] },
  };
}
function sink() {
  'worklet';
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
    animations: { opacity: withTiming(0, timings.exit), transform: [{ translateY: withTiming(40, timings.exit) }] },
  };
}

/** The same two for the Windows app. */
const RISE = eased((p) => ({ opacity: p, transform: [{ translateY: 40 * (1 - p) }] })).duration(350);
const SINK = eased((p) => ({ opacity: 1 - p, transform: [{ translateY: 40 * p }] })).duration(220);

const close = () => {
  setFullScreen(false);
  useShellStore.setState({ bigLyrics: false });
};

export function BigLyrics({ song }: { song: Song }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const top = SHELL.top + insets.top;
  const reduced = useReducedMotion();
  const full = useFullScreen();
  const edge = full || !isDesktop;
  const { back, tint } = useCoverColors(song.thumbnail);
  const look = useMemo(() => ({ size: clamp(Math.round(width * 0.032), 28, 60), tint, side: Math.round(width * 0.165) }), [width, tint]);
  const [menuOpen, setMenuOpen] = useState(false);

  // The strip behind Windows' own buttons takes the colour too, and gives it back.
  useEffect(() => desktop?.frame(back, WHITE), [back]);
  useEffect(() => () => desktop?.frame(colors.frame, colors.ink), []);

  return (
    <Animated.View
      accessibilityLabel="Full-size lyrics"
      entering={reduced ? FadeIn.duration(150) : isDesktop ? RISE : rise}
      exiting={reduced ? FadeOut.duration(150) : isDesktop ? SINK : sink}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: SHELL.player + insets.bottom, overflow: 'hidden', backgroundColor: back }}>
      <Animated.View key={back} entering={FadeIn.duration(450)} exiting={FadeOut.duration(450)} style={[FILL, { backgroundColor: back }]} />
      <View style={{ flex: 1, paddingTop: top }}>
        <Lyrics song={song} fill look={look} />
      </View>
      <LinearGradient
        pointerEvents="none"
        colors={[back, `${back}00`]}
        locations={[0.35, 1]}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top + SHELL.top * 1.4 }}
      />
      {/* The window is still dragged by its top edge. */}
      <View
        style={[
          { position: 'absolute', top: 0, left: 0, right: 0, height: top, paddingTop: insets.top, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xxs, paddingRight: edge ? spacing.base : SHELL.windowButtons },
          desktopStyle({ WebkitAppRegion: 'drag' }),
        ]}>
        <View style={[{ flexDirection: 'row', gap: isDesktop ? spacing.xxs : spacing.sm }, HELD]}>
          {isDesktop ? null : <StatusBar style="light" />}
          <BarButton
            label="Lyrics at the side"
            tip="below"
            onPress={() => {
              close();
              useShellStore.setState({ panel: 'lyrics' });
            }}>
            <PanelRight size={19} color={WHITE} />
          </BarButton>
          <BarButton label="Song options" tip="below" onPress={() => setMenuOpen(true)}>
            <Ellipsis size={20} color={WHITE} />
          </BarButton>
          {isDesktop ? (
            <BarButton label={full ? 'Exit full screen' : 'Full screen'} tip="below" tipEnd={full} onPress={() => setFullScreen(!full)}>
              {full ? <Shrink size={19} color={WHITE} /> : <Expand size={19} color={WHITE} />}
            </BarButton>
          ) : null}
          <BarButton label="Close lyrics" tip="below" tipEnd={full} onPress={close}>
            <X size={20} color={WHITE} />
          </BarButton>
        </View>
      </View>
      <SongMenu song={song} visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </Animated.View>
  );
}
