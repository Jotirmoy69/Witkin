/**
 * WelcomeGate — what the app opens on until the listener is signed in. It lies
 * over the whole app and fades away once Google has answered.
 *
 * Four big words on black, lit one after another, above a sheet with the sign-in
 * button and the developer credit. The words are vector outlines in a fixed
 * colour; only a bright copy on top of each is animated, so they cannot go missing.
 */

import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Artwork } from '@/components/ui/Artwork';
import { WORD_HEIGHT, WORDS } from '@/components/layout/welcomeWords';
import { PressableScale } from '@/components/ui/PressableScale';
import { squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { ToastHost } from '@/components/ui/ToastHost';
import { fonts } from '@/design/tokens';
import { accountsAvailable } from '@/lib/supabase';
import { useAccountStore } from '@/store/accountStore';

const INK = '#111111';
const MUTED = '#6b6b70';
const NIGHT = '#141414';
const LIT = '#f6f4f2';
const DIM = '#6f6a66';
const FIRST_LIT = 2;
/** How long the light stays on a word, and takes to move on. */
const HOLD_MS = 900;
const MOVE_MS = 450;

/** One word, `scale` times its drawn size. */
function Outline({ index, scale, color }: { index: number; scale: number; color: string }) {
  const { width, d } = WORDS[index];
  return (
    <Svg width={width * scale} height={WORD_HEIGHT * scale} viewBox={`0 0 ${width} ${WORD_HEIGHT}`}>
      <Path d={d} fill={color} />
    </Svg>
  );
}

function Word({ index, light, scale }: { index: number; light: SharedValue<number>; scale: number }) {
  const bright = useAnimatedStyle(() => {
    // How near the light is, going round from the last word to the first.
    const away = Math.abs(light.value - index) % WORDS.length;
    return { opacity: Math.max(0, 1 - Math.min(away, WORDS.length - away)) };
  });
  return (
    <View>
      <Outline index={index} scale={scale} color={DIM} />
      <Animated.View style={[StyleSheet.absoluteFill, bright]}>
        <Outline index={index} scale={scale} color={LIT} />
      </Animated.View>
    </View>
  );
}

function Words() {
  const still = useReducedMotion();
  const { height } = useWindowDimensions();
  const light = useSharedValue(FIRST_LIT);
  const turn = useSharedValue(0);
  // Smaller on a short screen, so all four stay above the sheet.
  const size = Math.max(44, Math.min(76, (height - 400) / 4.6));

  useEffect(() => {
    if (still) return;
    const step = (to: number) => withDelay(HOLD_MS, withTiming(to, { duration: MOVE_MS }));
    light.value = withRepeat(
      withSequence(
        step(3),
        step(4),
        // Four is the first word again; drop back without showing it.
        withTiming(0, { duration: 0 }),
        step(1),
        step(2),
      ),
      -1,
    );
    turn.value = withRepeat(withTiming(360, { duration: 9000, easing: Easing.linear }), -1);
  }, [light, still, turn]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));

  return (
    <View>
      {WORDS.map((word, i) => (
        <Word key={word.text} index={i} light={light} scale={size / 76} />
      ))}
      <Animated.View style={[styles.record, spin]}>
        <Artwork size={size * 1.25} tone="light" />
      </Animated.View>
    </View>
  );
}

function InstagramMark() {
  return (
    <Svg width={15} height={15} viewBox="0 0 187 187">
      <Rect x={8} y={8} width={171} height={171} rx={50} stroke={MUTED} strokeWidth={15} fill="none" />
      <Circle cx={93.5} cy={93.5} r={39} stroke={MUTED} strokeWidth={15} fill="none" />
      <Circle cx={144} cy={44} r={12} fill={MUTED} />
    </Svg>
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
      <StatusBar style="light" />

      <View style={[styles.top, { paddingTop: insets.top }]} accessible accessibilityLabel="Play. Save. Jam. Repeat.">
        <Words />
      </View>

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
        <View style={styles.credit}>
          <InstagramMark />
          <Text style={styles.made}>
            Made by <Text style={styles.handle}>@wizard.sense</Text>
          </Text>
        </View>
      </Animated.View>

      <ToastHost />
    </Animated.View>
  );
}

export function WelcomeGate() {
  const email = useAccountStore((s) => s.email);
  // Mounted only while needed, so the entrance plays again after signing out.
  return accountsAvailable && !email ? <Welcome /> : null;
}

const styles = StyleSheet.create({
  page: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: NIGHT, zIndex: 200 },
  top: { flex: 1, justifyContent: 'center', paddingHorizontal: 28, overflow: 'hidden' },
  record: { position: 'absolute', right: 4, top: 8 },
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
  credit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 16 },
  made: { fontFamily: fonts.interRegular, fontSize: 13, lineHeight: 18, color: MUTED },
  handle: { fontFamily: fonts.interMedium, fontSize: 13, lineHeight: 18, color: INK },
});
