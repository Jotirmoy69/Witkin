/**
 * Text whose digits roll up or down to their new value, like a counter. For times and counts.
 *
 * After "Animated number" (Skiper 37) by Gxuri, Skiper UI: https://skiper-ui.com/v1/skiper37
 */

import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Text, type TextProps } from '@/components/ui/Text';
import { EASE_OUT } from '@/design/motion';

/** The 0 is there twice, so that 9 rolls on to it. */
const COLUMN = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n0';
const LINES = 11;
const ROLL = { duration: 600, easing: EASE_OUT };

const JUSTIFY = { left: 'flex-start', center: 'center', right: 'flex-end' } as const;

/** "1h 5m" as 15: enough to tell whether it grew. */
const amount = (text: string) => Number(text.replace(/\D/g, ''));

interface RollingTextProps extends Pick<TextProps, 'variant' | 'color'> {
  /** How the letters look. Widths and margins go on a view around it. */
  style?: StyleProp<TextStyle>;
  align?: keyof typeof JUSTIFY;
  /** For what only ever counts up: 59 rolls on to 0, not back. */
  rising?: boolean;
  children: string;
}

export function RollingText({ variant, color, style, align = 'left', rising = false, children }: RollingTextProps) {
  const reduced = useReducedMotion();
  const [seen, setSeen] = useState({ text: children, up: true });
  if (seen.text !== children) setSeen({ text: children, up: rising || amount(children) >= amount(seen.text) });

  const look = { variant, color, style: [style, styles.digits] };
  if (reduced || !/\d/.test(children)) {
    return (
      <Text {...look} style={[look.style, { textAlign: align }]}>
        {children}
      </Text>
    );
  }

  // Keyed from the right, so the seconds stay the seconds when the text gets longer.
  const parts = [...children.matchAll(/\d|\D+/g)].map(([text], i, all) => ({ text, key: all.length - i }));

  return (
    <View accessible accessibilityRole={Platform.OS === 'web' ? 'image' : 'text'} accessibilityLabel={children}>
      <View aria-hidden style={[styles.row, { justifyContent: JUSTIFY[align] }]}>
        {parts.map(({ text, key }) =>
          /\d/.test(text) ? (
            <Digit key={key} digit={Number(text)} up={seen.up} look={look} />
          ) : (
            // Plain spaces at the end of a text can lose their width.
            <Text key={key} {...look}>
              {text.replace(/ /g, '\u00a0')}
            </Text>
          ),
        )}
      </View>
    </View>
  );
}

function Digit({ digit, up, look }: { digit: number; up: boolean; look: TextProps }) {
  // Counts on past 9 and below 0, so the column never has to spin back.
  const [turn, setTurn] = useState({ digit, to: digit });
  if (turn.digit !== digit) {
    setTurn({ digit, to: turn.to + (up ? (digit - turn.digit + 10) % 10 : -((turn.digit - digit + 10) % 10)) });
  }

  const { to } = turn;
  const pos = useSharedValue(to);
  const rolledTo = useRef(to);
  useEffect(() => {
    if (rolledTo.current === to) return;
    rolledTo.current = to;
    pos.set(withTiming(to, ROLL));
  }, [to, pos]);

  // In percent of the column's own height, so nothing has to be measured.
  const column = useAnimatedStyle(() => {
    const line = ((pos.get() % 10) + 10) % 10;
    return { transform: [{ translateY: `${((-100 * line) / LINES).toFixed(3)}%` as `${number}%` }] };
  });

  return (
    <View style={styles.cell}>
      {/* Unseen: it gives the cell its size and baseline. */}
      <Text {...look} style={[look.style, styles.unseen]}>
        0
      </Text>
      <Animated.View style={[styles.column, column]}>
        <Text {...look}>{COLUMN}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  digits: { fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row' },
  cell: { overflow: 'hidden' },
  unseen: { opacity: 0 },
  column: { position: 'absolute', top: 0, left: 0, right: 0 },
});
