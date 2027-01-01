/** TipNotice — the Dynamic Island telling what the app can do, with a tick for "got it". */

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { TickButton } from '@/components/ui/TickButton';
import { colors, rounded, sizes, spacing, themed } from '@/design/tokens';
import { useTipTimeout } from '@/hooks/useOpeningTip';
import type { Tip } from '@/lib/tips';
import { useTipStore } from '@/store/tipStore';

const MARK = 40;

export function TipNotice({ tip, width }: { tip: Tip; width: number }) {
  const tick = useTipStore((s) => s.tick);
  const hide = useTipStore((s) => s.hide);
  const [held, setHeld] = useState(false);
  useTipTimeout(held);
  const { icon: Icon, action } = tip;

  return (
    <View style={[styles.tip, { width }]} accessibilityLiveRegion="polite">
      {/* A press on the words puts it away for now; only the tick is for good. */}
      <Pressable accessibilityHint="Hides this tip for now" onPress={hide} style={styles.words}>
        <View style={styles.mark}>
          <Icon size={20} color={colors.onDark} />
        </View>
        <View style={styles.text}>
          <Text variant="titleSm" color="onDark">
            {tip.title}
          </Text>
          <Text variant="bodySm" color="onDarkSoft">
            {tip.text}
          </Text>
        </View>
      </Pressable>
      <View style={styles.actions}>
        {action ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={action.label}
            onPress={() => {
              tick();
              action.run();
            }}
            style={styles.action}>
            <Text variant="button" color="onDark">
              {action.label}
            </Text>
          </PressableScale>
        ) : null}
        <TickButton label="Got it" onTick={() => setHeld(true)} onPress={tick} />
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  tip: { padding: spacing.base, gap: spacing.xs },
  words: { flexDirection: 'row', gap: spacing.sm },
  mark: {
    width: MARK,
    height: MARK,
    borderRadius: rounded.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  text: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.sm },
  action: {
    height: sizes.buttonHeight,
    paddingHorizontal: spacing.md,
    borderRadius: rounded.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
}));
