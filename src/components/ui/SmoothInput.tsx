/**
 * SmoothInput — a TextInput whose cursor glides to its new place on a spring.
 *
 * The native cursor is hidden and ours is placed by measuring the text before
 * it. Where that can't be measured (several lines, or text wider than the box
 * and scrolled by the system) the native cursor comes back.
 */

import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { colors } from '@/design/tokens';

const SPRING = { stiffness: 500, damping: 30, mass: 0.5 };
const CARET_WIDTH = 2;

export function SmoothInput({ style, value = '', multiline, onFocus, onBlur, onSelectionChange, ...rest }: TextInputProps) {
  const [focused, setFocused] = useState(false);
  const [selection, setSelection] = useState<{ start: number; end: number }>();
  const [boxWidth, setBoxWidth] = useState(0);
  const [textWidth, setTextWidth] = useState(0);
  const [fullWidth, setFullWidth] = useState(0);
  const x = useSharedValue(0);
  const opacity = useSharedValue(0);

  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  // Set explicitly, because Android pads a text field by itself when we don't.
  const padding = Number(flat.paddingLeft ?? flat.paddingHorizontal ?? flat.padding ?? 4);
  const paddingEnd = Number(flat.paddingRight ?? flat.paddingHorizontal ?? flat.padding ?? 4);
  const fontSize = flat.fontSize ?? 14;
  const font: TextStyle = {
    fontFamily: flat.fontFamily,
    fontSize,
    fontWeight: flat.fontWeight,
    letterSpacing: flat.letterSpacing,
  };

  const before = value.slice(0, Math.min(selection?.end ?? value.length, value.length));
  const fits = !multiline && (boxWidth === 0 || fullWidth + CARET_WIDTH <= boxWidth - padding - paddingEnd);
  const selecting = !!selection && selection.start !== selection.end;
  const shown = focused && fits && !selecting;

  useEffect(() => {
    const target = padding + (before ? textWidth : 0);
    // Appearing, the cursor starts in place; after that it glides.
    x.value = opacity.value === 0 ? target : withSpring(target, SPRING);
    opacity.value = shown ? 1 : 0;
  }, [before, textWidth, padding, shown, x, opacity]);

  const caret = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateX: x.value }] }));

  return (
    <View
      style={{ flex: flat.flex, alignSelf: flat.alignSelf, justifyContent: 'center' }}
      onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}>
      <TextInput
        {...rest}
        value={value}
        multiline={multiline}
        caretHidden={fits}
        // The wrapper takes any flex; in its column the field would collapse.
        style={[style, { flex: 0, alignSelf: 'stretch', paddingLeft: padding, paddingRight: paddingEnd }]}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        onSelectionChange={(e) => {
          setSelection(e.nativeEvent.selection);
          onSelectionChange?.(e);
        }}
      />
      {/* Measured off screen, wide enough never to wrap. */}
      <View pointerEvents="none" style={styles.measure} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Text style={[font, styles.line]} onLayout={(e) => setTextWidth(e.nativeEvent.layout.width)}>
          {before}
        </Text>
        <Text style={[font, styles.line]} onLayout={(e) => setFullWidth(e.nativeEvent.layout.width)}>
          {value}
        </Text>
      </View>
      <Animated.View pointerEvents="none" style={[styles.caret, { height: fontSize * 1.25, backgroundColor: flat.color ?? colors.ink }, caret]} />
    </View>
  );
}

const styles = StyleSheet.create({
  measure: { position: 'absolute', left: 0, top: 0, width: 4000, opacity: 0 },
  line: { alignSelf: 'flex-start' },
  caret: { position: 'absolute', left: 0, width: CARET_WIDTH, borderRadius: 1 },
});
