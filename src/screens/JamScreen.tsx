/**
 * JamScreen — start or join a room, then listen together.
 * Songs are picked the usual way anywhere in the app; everyone hears them.
 */

import { BlurTargetView, BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { CodeInput } from '@/components/jam/CodeInput';
import { Card, JamRoom } from '@/components/jam/JamRoom';
import { KeyboardLift } from '@/components/jam/KeyboardLift';
import { FloatingReactions } from '@/components/jam/Reactions';
import { Screen } from '@/components/layout/Screen';
import { Artwork } from '@/components/ui/Artwork';
import { Button, HeaderActionButton } from '@/components/ui/Button';
import { ProfilePhoto } from '@/components/ui/ProfilePhoto';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { accountsAvailable } from '@/lib/supabase';
import { useJamStore } from '@/store/jamStore';

/** A turning record with the listener beside two empty seats. */
function Hero({ disc, paused }: { disc: React.RefObject<View | null>; paused: boolean }) {
  const still = useReducedMotion();
  const turn = useSharedValue(0);

  useEffect(() => {
    // Held while blurred: older Android has to redo the blur for every frame that moves.
    if (still || paused) return cancelAnimation(turn);
    turn.value = turn.value % 360;
    turn.value = withRepeat(withTiming(turn.value + 360, { duration: 9000, easing: Easing.linear }), -1, false);
  }, [still, paused, turn]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const seat = { width: 48, height: 48, borderRadius: 24, borderWidth: 3, borderColor: colors.canvas, marginLeft: -12 };

  return (
    <View style={{ alignItems: 'center', gap: spacing.base, marginBottom: spacing.xl }}>
      <View ref={disc} collapsable={false}>
        <Animated.View style={spin}>
          <Artwork size={180} />
        </Animated.View>
      </View>
      <View style={{ flexDirection: 'row', marginTop: -36, paddingLeft: 12 }}>
        <View style={[seat, { overflow: 'hidden' }]}>
          <ProfilePhoto size={42} />
        </View>
        <View style={[seat, { backgroundColor: '#e8a18a' }]} />
        <View style={[seat, { backgroundColor: '#8fa9c4' }]} />
      </View>
      <Text variant="displayMd" style={{ textAlign: 'center' }}>
        Listen together
      </Text>
      <Text variant="bodyMd" color="body" style={{ textAlign: 'center' }}>
        The same song, at the same moment, on every phone.
      </Text>
    </View>
  );
}

export function JamScreen() {
  const { code, joining, start, join } = useJamStore();
  const [typed, setTyped] = useState('');
  const [entering, setEntering] = useState(false);
  const disc = useRef<View>(null);
  const behind = useRef<View>(null);
  // Puts the keyboard away first, so the room does not open behind it.
  const enter = (value: string) => {
    if (joining) return;
    Keyboard.dismiss();
    void join(value);
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        {/* Everything the code card floats over. While a code is typed it is blurred
            and takes no touches, so a tap there closes the keyboard. */}
        <View pointerEvents={entering ? 'none' : 'auto'} style={styles.room}>
          {/* Android blurs only what is inside this target, on any version. */}
          <BlurTargetView ref={behind} style={styles.inset}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
              <HeaderActionButton label="Back" onPress={() => router.navigate('/')}>
                <ChevronLeft size={22} color={colors.body} />
              </HeaderActionButton>
              <Text variant="displayLg">Jam</Text>
            </View>
            {accountsAvailable && !code ? (
              <>
                <Hero disc={disc} paused={entering} />
                <Button label={joining ? 'Please wait...' : 'Start a jam'} fullWidth onPress={() => !joining && void start()} />
                <View style={{ height: spacing.xl }} />
              </>
            ) : null}
          </BlurTargetView>
          {entering ? (
            <Animated.View entering={FadeIn.duration(250)} style={StyleSheet.absoluteFill}>
              <BlurView blurTarget={behind} blurMethod="dimezisBlurView" intensity={60} tint="light" style={StyleSheet.absoluteFill} />
            </Animated.View>
          ) : null}
        </View>

        {!accountsAvailable ? (
          <Card>
            <Text variant="bodySm" color="body">
              Jam works in the Android app.
            </Text>
          </Card>
        ) : code ? (
          <JamRoom code={code} />
        ) : (
          <KeyboardLift over={disc} onChange={setEntering}>
            <Card title="Join a friend">
              <CodeInput value={typed} onChange={setTyped} onComplete={enter} />
              <Button label="Join" variant="secondary" fullWidth onPress={() => enter(typed)} />
            </Card>
          </KeyboardLift>
        )}
      </Screen>
      <FloatingReactions />
    </View>
  );
}

const styles = StyleSheet.create({
  // Reaches past the page padding, so shadows and the blur are not cut off square.
  room: { margin: -spacing.base },
  inset: { padding: spacing.base },
});

export default JamScreen;
