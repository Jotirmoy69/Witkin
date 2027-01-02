/**
 * JamScreen — start or join a room, then listen together.
 * Songs are picked the usual way anywhere in the app; everyone hears them.
 */

import { BlurTargetView, BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { ChevronLeft, WifiOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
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
import { HotspotGuide } from '@/components/jam/HotspotGuide';
import { Card, JamRoom } from '@/components/jam/JamRoom';
import { KeyboardLift } from '@/components/jam/KeyboardLift';
import { FloatingReactions } from '@/components/jam/Reactions';
import { Screen } from '@/components/layout/Screen';
import { Artwork } from '@/components/ui/Artwork';
import { Button, HeaderActionButton } from '@/components/ui/Button';
import { ProfilePhoto } from '@/components/ui/ProfilePhoto';
import { Text } from '@/components/ui/Text';
import { colors, spacing, themed, isDark } from '@/design/tokens';
import { accountsAvailable } from '@/lib/supabase';
import { goToTab } from '@/lib/goToTab';
import { useJamStore } from '@/store/jamStore';

/** The developer's GitHub picture; kept on the phone once loaded, so it shows offline too. */
const DEVELOPER_PHOTO = 'https://github.com/Jotirmoy69.png?size=128';

/** A turning record with the listener, the developer and an empty seat. */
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
        <View style={[seat, { overflow: 'hidden', backgroundColor: '#e8a18a' }]}>
          <Image source={DEVELOPER_PHOTO} style={{ width: 42, height: 42 }} contentFit="cover" accessibilityLabel="The developer" />
        </View>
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

function Title() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <HeaderActionButton label="Back" onPress={() => goToTab('/')}>
        <ChevronLeft size={22} color={colors.body} />
      </HeaderActionButton>
      <Text variant="displayLg">Jam</Text>
    </View>
  );
}

export function JamScreen() {
  const { code, joining, offline, start, join, leave } = useJamStore();
  const [guide, setGuide] = useState(false);
  const { height: screenHeight } = useWindowDimensions();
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

  if (code) {
    return (
      <View style={{ flex: 1 }}>
        <JamRoom code={code} title={<Title />} />
        <FloatingReactions />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <View style={styles.header}>
          <Title />
          {Platform.OS === 'android' ? (
            <Button
              label="No internet?"
              variant="outline"
              icon={<WifiOff size={18} color={colors.ink} />}
              onPress={() => setGuide(true)}
              style={{ marginLeft: 'auto', alignSelf: 'center' }}
            />
          ) : null}
        </View>
        {/* Everything the code card floats over. While a code is typed it is blurred
            and takes no touches, so a tap there closes the keyboard. */}
        <View pointerEvents={entering ? 'none' : 'auto'} style={styles.room}>
          {/* Android blurs only what is inside this target, on any version. */}
          <BlurTargetView ref={behind} style={styles.inset}>
            {accountsAvailable ? (
              <>
                <Hero disc={disc} paused={entering} />
                <Button
                  label={joining ? (offline ? 'Looking for the host...' : 'Please wait...') : 'Start a jam'}
                  fullWidth
                  onPress={() => !joining && void start()}
                />
                {joining && offline ? <Button label="Cancel" variant="secondary" fullWidth onPress={leave} style={{ marginTop: spacing.sm }} /> : null}
                <View style={{ height: spacing.xl }} />
              </>
            ) : null}
          </BlurTargetView>
          {entering ? (
            // On to the bottom of the screen, or the frost ends in a line under the keyboard.
            <Animated.View entering={FadeIn.duration(250)} style={[StyleSheet.absoluteFill, { bottom: -screenHeight }]}>
              <BlurView blurTarget={behind} blurMethod="dimezisBlurView" intensity={50} tint={isDark() ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
            </Animated.View>
          ) : null}
        </View>

        {!accountsAvailable ? (
          <Card>
            <Text variant="bodySm" color="body">
              Jam works in the Android app.
            </Text>
          </Card>
        ) : (
          <KeyboardLift over={disc} onChange={setEntering}>
            <Card title="Join a friend">
              <CodeInput value={typed} onChange={setTyped} onComplete={enter} />
              <Button label="Join" variant="secondary" fullWidth onPress={() => enter(typed)} />
            </Card>
          </KeyboardLift>
        )}
      </Screen>
      <HotspotGuide visible={guide} onClose={() => setGuide(false)} />
      <FloatingReactions />
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  // Reaches past the page padding, so shadows and the blur are not cut off square.
  room: { margin: -spacing.base },
  // Painted, or shadows and the blur show as grey squares inside the target.
  inset: { padding: spacing.base, backgroundColor: colors.canvas },
  // Kept outside the blur target, which cuts shadows into squares, and drawn over it.
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg, zIndex: 1 },
}));

export default JamScreen;
