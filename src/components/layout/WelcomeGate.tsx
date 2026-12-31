/**
 * WelcomeGate — what the app opens on until the listener is signed in. It lies
 * over the whole app and fades away once Google has answered.
 */

import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeOut, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Rect } from 'react-native-svg';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { ToastHost } from '@/components/ui/ToastHost';
import { fonts } from '@/design/tokens';
import { accountsAvailable } from '@/lib/supabase';
import { useAccountStore } from '@/store/accountStore';

const INK = '#000000';
const BUTTON = '#333031';
const MARK = 62;
const BUTTON_HEIGHT = 34;
/** Height of the mark, the gap and the name together. */
const GROUP_HEIGHT = 100;
/** Where the middle of that group sits, as a share of the screen. */
const GROUP_CENTRE = 0.372;

function InstagramMark() {
  return (
    <Svg width={MARK} height={MARK} viewBox="0 0 187 187">
      <Rect x={7.25} y={7.25} width={172.5} height={172.5} rx={50} stroke={INK} strokeWidth={14.5} fill="none" />
      <Circle cx={93.5} cy={93.5} r={38.5} stroke={INK} strokeWidth={14.5} fill="none" />
      <Circle cx={144} cy={44} r={11} fill={INK} />
    </Svg>
  );
}

/**
 * Each part rises into place a little after the one before. Only the position
 * moves: the name and the mark are visible even if an animation never runs.
 */
function useRise(delay: number) {
  const offset = useSharedValue(24);
  useEffect(() => {
    offset.value = withDelay(delay, withSpring(0, { damping: 20, stiffness: 160 }));
  }, [delay, offset]);
  return useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
}

export function WelcomeGate() {
  const email = useAccountStore((s) => s.email);
  const busy = useAccountStore((s) => s.busy);
  const signIn = useAccountStore((s) => s.signIn);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const markRise = useRise(80);
  const nameRise = useRise(180);
  const footerRise = useRise(300);

  if (!accountsAvailable || email) return null;

  return (
    <Animated.View exiting={FadeOut.duration(320)} style={styles.page} accessibilityViewIsModal>
      <View style={[styles.group, { top: height * GROUP_CENTRE - GROUP_HEIGHT / 2 }]}>
        <Animated.View style={markRise}>
          <InstagramMark />
        </Animated.View>
        <Animated.View style={nameRise}>
          <Text style={styles.handle}>@wizard.sense</Text>
        </Animated.View>
      </View>

      <Animated.View style={[styles.footer, { bottom: insets.bottom + 24 }, footerRise]}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Sign up or log in with Google"
          accessibilityState={{ busy }}
          disabled={busy}
          onPress={() => void signIn()}
          scale={0.97}
          // The button is slimmer than a comfortable touch target.
          hitSlop={8}
          style={styles.button}>
          {busy ? <ActivityIndicator color="#ffffff" size="small" /> : <Text style={styles.label}>Sign up / Log in</Text>}
        </PressableScale>
      </Animated.View>

      <ToastHost />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#ffffff', zIndex: 200 },
  group: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 12 },
  handle: { fontFamily: fonts.interRegular, fontSize: 21, lineHeight: 26, letterSpacing: -0.2, color: INK },
  footer: { position: 'absolute', left: 24, right: 24 },
  button: {
    height: BUTTON_HEIGHT,
    borderRadius: 13,
    backgroundColor: BUTTON,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: fonts.interRegular, fontSize: 11, lineHeight: 14, color: '#ffffff' },
});
