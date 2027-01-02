/**
 * WelcomeGate — what the app opens on until the listener is signed in. It lies
 * over the whole app and fades away once Google has answered.
 *
 * A tilted wall of covers made from the app's own shapes, above a sheet with the
 * sign-in button and the developer credit. The covers only drift: all of them
 * are there even if nothing animates.
 */

import { Music } from 'lucide-react-native';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { InstagramMark } from '@/components/ui/InstagramMark';
import { PressableScale } from '@/components/ui/PressableScale';
import { Squircle, squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { TopFade } from '@/components/ui/TopFade';
import { IslandHost } from '@/components/ui/IslandHost';
import { fonts } from '@/design/tokens';
import { isDesktop } from '@/desktop/bridge';
import { accountOptional, accountsAvailable } from '@/lib/supabase';
import { useAccountStore } from '@/store/accountStore';

const INK = '#111111';
const MUTED = '#6b6b70';
const PAPER = '#ebe7e4';
/** Cover colour, and the colour of the shape on it. */
const TONES = [
  ['#141414', '#ebe7e4'],
  ['#c9bfb6', '#141414'],
  ['#f6f4f2', '#141414'],
  ['#5b5450', '#ebe7e4'],
  ['#a89c92', '#f6f4f2'],
  ['#2b2725', '#c9bfb6'],
];
/** Sizes as designed for a 360-wide screen. */
const TILE_W = 136;
const TILE_H = 150;
const GAP = 14;
/** Each column: how far it starts above the others, and its covers. */
const COLUMNS = [
  { top: 0, tiles: [0, 1, 2, 3, 4, 5] },
  { top: -70, tiles: [5, 2, 0, 4, 1, 3] },
  { top: -30, tiles: [3, 4, 5, 1, 0, 2] },
];
const BARS = [26, 52, 70, 38, 58];
const GROOVES =
  'M37.5909 91.3052C42.8725 93.4818 47.8531 94.6021 53.5699 94.6021C38.8777 94.0607 25.0017 81.0671 25.0017 81.0671C25.0017 81.0671 11.942 68.615 11.3978 51.2903C11.3978 56.978 11.8436 62.6101 14.0313 67.865C16.219 73.1198 19.4256 77.8945 23.468 81.9163C27.5103 85.9382 32.3093 89.1285 37.5909 91.3052ZM72.8902 17.4421C68.0714 14.3741 63.364 12.3989 57.7356 11.3977C72.1059 14.5038 83.4919 29.7266 83.4919 29.7266C83.4919 29.7266 94.1691 44.2734 91.6708 61.4257C92.6669 55.8258 93.2143 50.2027 91.9807 44.646C90.747 39.0892 88.4262 33.8268 85.1507 29.1591C81.8751 24.4915 77.709 20.51 72.8902 17.4421ZM38.646 79.8954C42.0719 81.3274 45.3026 82.0644 49.0107 82.0644C39.4806 81.7083 30.48 73.1599 30.48 73.1599C30.48 73.1599 22.0088 64.9677 21.6559 53.5698C21.6559 57.3118 21.945 61.0171 23.3641 64.4742C24.7832 67.9314 26.8631 71.0726 29.4852 73.7186C32.1072 76.3645 35.2201 78.4634 38.646 79.8954ZM68.3847 27.8861C65.2625 25.8762 62.2108 24.5848 58.56 23.9354C67.8804 25.9551 75.2448 35.9476 75.2448 35.9476C75.2448 35.9476 82.1504 45.4968 80.5018 56.7803C81.1572 53.0961 81.5214 49.3974 80.7297 45.7452C79.938 42.093 78.4403 38.6361 76.3222 35.5718C74.204 32.5075 71.5068 29.8959 68.3847 27.8861Z';

function Shape({ kind, color, back, scale }: { kind: number; color: string; back: string; scale: number }) {
  if (kind === 0) {
    return (
      <Svg width={96 * scale} height={96 * scale} viewBox="0 0 106 106">
        <Circle cx={53} cy={53} r={53} fill={color} />
        <Circle cx={52.43} cy={53.57} r={19.38} fill={back} />
        <Path d={GROOVES} fill={back} />
        <Circle cx={52.43} cy={53.57} r={3.42} fill={color} />
      </Svg>
    );
  }
  if (kind === 1) return <Music size={44 * scale} color={color} strokeWidth={1.5} />;
  if (kind === 2) return <View style={{ width: 64 * scale, height: 64 * scale, borderRadius: 32 * scale, backgroundColor: color }} />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 * scale }}>
      {BARS.map((height) => (
        <View key={height} style={{ width: 8 * scale, height: height * scale, borderRadius: 4 * scale, backgroundColor: color }} />
      ))}
    </View>
  );
}

function Cover({ index, scale }: { index: number; scale: number }) {
  const [back, color] = TONES[index % TONES.length];
  return (
    <Squircle
      style={{
        width: TILE_W * scale,
        height: TILE_H * scale,
        borderRadius: 26 * scale,
        backgroundColor: back,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Shape kind={(index * 3 + Math.floor(index / 3)) % 4} color={color} back={back} scale={scale} />
    </Squircle>
  );
}

function Column({ top, tiles, scale, up }: { top: number; tiles: number[]; scale: number; up: boolean }) {
  const still = useReducedMotion();
  const drift = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    drift.value = withRepeat(withTiming(1, { duration: 7000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [drift, still]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (up ? -28 : 28) * drift.value }] }));

  return (
    <Animated.View style={[{ gap: GAP * scale, marginTop: top * scale }, style]}>
      {tiles.map((index, i) => (
        <Cover key={i} index={index} scale={scale} />
      ))}
    </Animated.View>
  );
}

function Wall() {
  const { width } = useWindowDimensions();
  const scale = width / 360;
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.wall, { left: -55 * scale, top: -60 * scale, gap: GAP * scale }]}>
      {COLUMNS.map((column, i) => (
        <Column key={i} {...column} scale={scale} up={i !== 1} />
      ))}
    </View>
  );
}

function GoogleMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.5 24.5c0-1.6-.2-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.4 5.7c4.4-4 7.2-10 7.2-17.4z" />
      <Path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z" />
      <Path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.9 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </Svg>
  );
}

function Welcome() {
  const busy = useAccountStore((s) => s.busy);
  const signIn = useAccountStore((s) => s.signIn);
  const skip = useAccountStore((s) => s.skip);
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const rise = useSharedValue(still ? 0 : 80);

  useEffect(() => {
    if (!still) rise.value = withSpring(0, { damping: 20, stiffness: 150 });
  }, [rise, still]);

  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: rise.value }] }));
  // The same continuous corners as the rest of the app.
  const box = squircle(styles.sheet);

  return (
    <Animated.View exiting={FadeOut.duration(320)} style={styles.page} accessibilityViewIsModal>
      <Wall />
      <TopFade />

      <Animated.View style={[box.style, { marginBottom: insets.bottom + 10 }, sheet]}>
        {box.fill}
        <Text style={styles.title}>Witkins</Text>
        <Text style={styles.subtitle}>Your music, wherever you sign in.</Text>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Continue with Google"
          accessibilityState={{ busy }}
          disabled={busy}
          onPress={() => void signIn()}
          scale={0.97}
          style={styles.button}>
          {busy ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <>
              <GoogleMark />
              <Text style={styles.label}>Continue with Google</Text>
            </>
          )}
        </PressableScale>
        {accountOptional ? (
          <PressableScale accessibilityRole="button" accessibilityLabel="Not now" disabled={busy} onPress={skip} scale={0.97} style={styles.later}>
            <Text style={styles.laterLabel}>Not now</Text>
          </PressableScale>
        ) : null}
        <View style={styles.credit}>
          <InstagramMark color={MUTED} />
          <Text style={styles.made}>
            Made by <Text style={styles.handle}>@wizard.sense</Text> AKA Jotirmoy
          </Text>
        </View>
      </Animated.View>

      <IslandHost />
    </Animated.View>
  );
}

export function WelcomeGate() {
  const email = useAccountStore((s) => s.email);
  const skipped = useAccountStore((s) => s.skipped);
  // The Windows app can be used without an account; its top bar offers one.
  if (isDesktop) return null;
  // Mounted only while needed, so the entrance plays again after signing out.
  return accountsAvailable && !email && !(accountOptional && skipped) ? <Welcome /> : null;
}

const styles = StyleSheet.create({
  page: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: PAPER, zIndex: 200, justifyContent: 'flex-end', overflow: 'hidden' },
  wall: { position: 'absolute', flexDirection: 'row', transform: [{ rotate: '-9deg' }] },
  sheet: {
    marginHorizontal: 10,
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 20,
    borderRadius: 34,
    backgroundColor: '#ffffff',
    elevation: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.14,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: -6 },
  },
  title: { fontFamily: fonts.displayBold, fontSize: 34, lineHeight: 41, letterSpacing: -0.4, color: INK, textAlign: 'center' },
  subtitle: { fontFamily: fonts.interRegular, fontSize: 17, lineHeight: 22, letterSpacing: -0.43, color: MUTED, textAlign: 'center', marginTop: 6, marginBottom: 24 },
  button: { height: 52, borderRadius: 16, backgroundColor: '#141414', flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.interMedium, fontSize: 17, lineHeight: 22, letterSpacing: -0.43, color: '#ffffff' },
  later: { height: 44, marginTop: 6, alignItems: 'center', justifyContent: 'center' },
  laterLabel: { fontFamily: fonts.interMedium, fontSize: 17, lineHeight: 22, letterSpacing: -0.43, color: INK },
  credit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 16 },
  made: { fontFamily: fonts.interRegular, fontSize: 13, lineHeight: 18, color: MUTED },
  handle: { fontFamily: fonts.interMedium, fontSize: 13, lineHeight: 18, color: INK },
});
