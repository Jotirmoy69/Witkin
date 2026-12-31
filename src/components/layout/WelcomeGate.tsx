/**
 * WelcomeGate — what the app opens on until the listener is signed in. It lies
 * over the whole app and fades away once Google has answered.
 *
 * Three cards say what an account is for, above a sheet with the sign-in button
 * and the developer credit. Animations only move things: nothing here starts out
 * invisible, so it all shows even if an animation never runs.
 */

import { Heart } from 'lucide-react-native';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Artwork } from '@/components/ui/Artwork';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { ToastHost } from '@/components/ui/ToastHost';
import { fonts } from '@/design/tokens';
import { accountsAvailable } from '@/lib/supabase';
import { useAccountStore } from '@/store/accountStore';

const INK = '#111111';
const MUTED = '#6b6b70';
const PAPER = '#ebe7e4';
const FRIENDS = ['#e8a18a', '#8fa9c4', '#a8bf8f'];
const WAVE = [12, 24, 16, 30, 18];
/** Soft colour behind the cards: centre (as shares of the screen) and tint. */
const GLOWS = [
  { id: 'peach', cx: '15%', cy: '15%', color: '#f3c9b5' },
  { id: 'lilac', cx: '90%', cy: '30%', color: '#c7cceb' },
  { id: 'butter', cx: '40%', cy: '65%', color: '#e9ddb8' },
];

function Glows() {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        {GLOWS.map((g) => (
          <RadialGradient key={g.id} id={g.id} cx={g.cx} cy={g.cy} rx="90%" ry="42%" fx={g.cx} fy={g.cy} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={g.color} stopOpacity={1} />
            <Stop offset="1" stopColor={g.color} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      {GLOWS.map((g) => (
        <Rect key={g.id} width="100%" height="100%" fill={`url(#${g.id})`} />
      ))}
    </Svg>
  );
}

/** Slides in from where it starts, then drifts a few points up and down. */
function Floating({ from, delay, tilt, shift, children }: { from: number; delay: number; tilt: number; shift: number; children: React.ReactNode }) {
  const still = useReducedMotion();
  const enter = useSharedValue(still ? 0 : from);
  const drift = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    enter.value = withDelay(delay, withSpring(0, { damping: 18, stiffness: 120 }));
    drift.value = withDelay(delay + 600, withRepeat(withTiming(-7, { duration: 2400, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [delay, drift, enter, still]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: shift + enter.value }, { translateY: drift.value }, { rotate: `${tilt}deg` }],
  }));

  return <Animated.View style={[styles.card, style]}>{children}</Animated.View>;
}

function CardText({ title, detail }: { title: string; detail: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.cardTitle} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.cardDetail} numberOfLines={1}>
        {detail}
      </Text>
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

  return (
    <Animated.View exiting={FadeOut.duration(320)} style={styles.page} accessibilityViewIsModal>
      <Glows />

      <View style={[styles.cards, { paddingTop: insets.top }]}>
        <Floating from={-420} delay={120} tilt={-4} shift={-10}>
          <Artwork size={48} />
          <CardText title="Now playing" detail="Your favourite song" />
          <View style={styles.wave}>
            {WAVE.map((h, i) => (
              <View key={i} style={[styles.bar, { height: h }]} />
            ))}
          </View>
        </Floating>
        <Floating from={420} delay={240} tilt={3} shift={16}>
          <CardText title="Jam" detail="Listen with friends" />
          <View style={styles.friends}>
            {FRIENDS.map((color) => (
              <View key={color} style={[styles.friend, { backgroundColor: color }]} />
            ))}
          </View>
        </Floating>
        <Floating from={-420} delay={360} tilt={-2} shift={-4}>
          <View style={styles.liked}>
            <Heart size={22} color="#ffffff" fill="#ffffff" />
          </View>
          <CardText title="Liked songs" detail="Saved to your account" />
        </Floating>
      </View>

      <Animated.View style={[styles.sheet, { marginBottom: insets.bottom + 10 }, sheet]}>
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
  page: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: PAPER, zIndex: 200 },
  cards: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 26, overflow: 'hidden' },
  card: {
    width: '76%',
    maxWidth: 320,
    height: 76,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    elevation: 8,
    shadowColor: '#3c281e',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
  },
  cardTitle: { fontFamily: fonts.interMedium, fontSize: 15, lineHeight: 20, letterSpacing: -0.23, color: INK },
  cardDetail: { fontFamily: fonts.interRegular, fontSize: 13, lineHeight: 18, letterSpacing: -0.08, color: MUTED },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bar: { width: 4, borderRadius: 2, backgroundColor: INK },
  friends: { flexDirection: 'row', paddingLeft: 9 },
  friend: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: '#ffffff', marginLeft: -9 },
  liked: { width: 48, height: 48, borderRadius: 13, backgroundColor: INK, alignItems: 'center', justifyContent: 'center' },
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
