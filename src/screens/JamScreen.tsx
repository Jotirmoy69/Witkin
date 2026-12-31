/**
 * JamScreen — start or join a room, then listen together.
 * Songs are picked the usual way anywhere in the app; everyone hears them.
 */

import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { CodeInput } from '@/components/jam/CodeInput';
import { Card, JamRoom } from '@/components/jam/JamRoom';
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
function Hero() {
  const still = useReducedMotion();
  const turn = useSharedValue(0);

  useEffect(() => {
    if (!still) turn.value = withRepeat(withTiming(360, { duration: 9000, easing: Easing.linear }), -1);
  }, [still, turn]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const seat = { width: 48, height: 48, borderRadius: 24, borderWidth: 3, borderColor: colors.canvas, marginLeft: -12 };

  return (
    <View style={{ alignItems: 'center', gap: spacing.base, marginBottom: spacing.xl }}>
      <Animated.View style={spin}>
        <Artwork size={180} />
      </Animated.View>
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

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
          <HeaderActionButton label="Back" onPress={() => router.navigate('/')}>
            <ChevronLeft size={22} color={colors.body} />
          </HeaderActionButton>
          <Text variant="displayLg">Jam</Text>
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
          <View>
            <Hero />
            <Button label={joining ? 'Please wait...' : 'Start a jam'} fullWidth onPress={() => !joining && void start()} />
            <View style={{ height: spacing.xl }} />
            <Card title="Join a friend">
              <CodeInput value={typed} onChange={setTyped} onComplete={(c) => !joining && void join(c)} />
              <Button label="Join" variant="secondary" fullWidth onPress={() => !joining && void join(typed)} />
            </Card>
          </View>
        )}
      </Screen>
      <FloatingReactions />
    </View>
  );
}

export default JamScreen;
