/** Reactions — the emoji bar, and the ones drifting up the screen. */

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { haptics } from '@/lib/haptics';
import { useJamStore, type JamReaction } from '@/store/jamStore';

const EMOJI = ['❤️', '🔥', '😂', '👏', '🎉'];
const LIFE_MS = 2200;

export function ReactionBar() {
  const react = useJamStore((s) => s.react);
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {EMOJI.map((emoji) => (
        <PressableScale
          key={emoji}
          accessibilityRole="button"
          accessibilityLabel={`React ${emoji}`}
          hitSlop={8}
          scale={0.8}
          onPress={() => {
            haptics.selection();
            react(emoji);
          }}>
          <Text style={styles.button}>{emoji}</Text>
        </PressableScale>
      ))}
    </View>
  );
}

function Floating({ reaction }: { reaction: JamReaction }) {
  const drop = useJamStore((s) => s.dropReaction);
  const still = useReducedMotion();
  const t = useSharedValue(0);
  // Spread them across the screen, the same way each time for the same one.
  const left = 12 + ((reaction.id * 37) % 70);

  useEffect(() => {
    t.value = withTiming(1, { duration: LIFE_MS, easing: Easing.out(Easing.quad) });
    const done = setTimeout(() => drop(reaction.id), LIFE_MS);
    return () => clearTimeout(done);
  }, [drop, reaction.id, t]);

  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.7 ? 1 : (1 - t.value) / 0.3,
    transform: [{ translateY: still ? -80 : -320 * t.value }],
  }));

  return (
    <Animated.View style={[styles.float, { left: `${left}%` }, style]}>
      <Text style={styles.big}>{reaction.emoji}</Text>
      <Text variant="bodySm" color="body" numberOfLines={1}>
        {reaction.by}
      </Text>
    </Animated.View>
  );
}

export function FloatingReactions() {
  const reactions = useJamStore((s) => s.reactions);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {reactions.map((r) => (
        <Floating key={r.id} reaction={r} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { fontSize: 30, lineHeight: 40 },
  big: { fontSize: 36, lineHeight: 46 },
  float: { position: 'absolute', bottom: 170, alignItems: 'center', maxWidth: 110 },
});
