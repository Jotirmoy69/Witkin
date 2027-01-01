/**
 * Squircle — Apple's continuous corners. iOS draws them itself (`borderCurve`);
 * Android only has circular corners, so there the box's background and border
 * are painted as an SVG path behind its content.
 *
 *  · <Squircle style={…}>   a View with continuous corners
 *  · squircle(style)        the same for another component: give it `style`,
 *                           and render `fill` as its first child
 *  · <SquircleInput …>      a SmoothInput in a squircle box
 */

import { getSvgPath } from 'figma-squircle';
import { useState } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type TextInputProps, type ViewProps, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useOnDark } from '@/components/ui/onDark';
import { SmoothInput } from '@/components/ui/SmoothInput';
import { colors, themed } from '@/design/tokens';

/** As soft as it goes: no circular arc, the curve eases in along the whole corner. */
const SMOOTHING = 1;
/** `rounded.pill` and `rounded.full`: capsules and circles stay round. */
const CAPSULE = 999;

type Radii = { topLeft: number; topRight: number; bottomLeft: number; bottomRight: number };

export function squirclePath(width: number, height: number, radii: Radii) {
  const largest = Math.max(radii.topLeft, radii.topRight, radii.bottomLeft, radii.bottomRight);
  return getSvgPath({
    width,
    height,
    cornerRadius: 0,
    topLeftCornerRadius: radii.topLeft,
    topRightCornerRadius: radii.topRight,
    bottomLeftCornerRadius: radii.bottomLeft,
    bottomRightCornerRadius: radii.bottomRight,
    // A square rounded all the way is a circle; leave it one.
    // Keep the curve on short boxes (rows, inputs) instead of turning it back into an arc.
    preserveSmoothing: true,
    cornerSmoothing: width === height && largest >= width / 2 ? 0 : SMOOTHING,
  });
}

function Fill({ radii, color, stroke, strokeWidth }: { radii: Radii; color: string; stroke: string; strokeWidth: number }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const inset = strokeWidth / 2;
  const width = size.width - strokeWidth;
  const height = size.height - strokeWidth;
  const inner = {
    topLeft: Math.max(0, radii.topLeft - inset),
    topRight: Math.max(0, radii.topRight - inset),
    bottomLeft: Math.max(0, radii.bottomLeft - inset),
    bottomRight: Math.max(0, radii.bottomRight - inset),
  };

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {width > 0 && height > 0 ? (
        <Svg width={size.width} height={size.height}>
          <Path
            d={squirclePath(width, height, inner)}
            transform={`translate(${inset} ${inset})`}
            fill={color}
            stroke={strokeWidth ? stroke : 'none'}
            strokeWidth={strokeWidth}
          />
        </Svg>
      ) : null}
    </View>
  );
}

export function squircle(style: StyleProp<ViewStyle>): { style: ViewStyle; fill: React.ReactNode } {
  const flat: ViewStyle = StyleSheet.flatten(style) ?? {};
  const base = typeof flat.borderRadius === 'number' ? flat.borderRadius : 0;
  const corner = (value: unknown) => (typeof value === 'number' ? value : base);
  const radii = {
    topLeft: corner(flat.borderTopLeftRadius),
    topRight: corner(flat.borderTopRightRadius),
    bottomLeft: corner(flat.borderBottomLeftRadius),
    bottomRight: corner(flat.borderBottomRightRadius),
  };
  const largest = Math.max(...Object.values(radii));
  if (!largest || largest >= CAPSULE) return { style: flat, fill: null };
  if (Platform.OS !== 'android') return { style: { ...flat, borderCurve: 'continuous' }, fill: null };

  const color = (flat.backgroundColor as string | undefined) ?? 'transparent';
  const stroke = (flat.borderColor as string | undefined) ?? 'transparent';
  const strokeWidth = flat.borderColor ? (flat.borderWidth ?? 0) : 0;
  if (color === 'transparent' && !strokeWidth) return { style: flat, fill: null };

  return {
    // The radius stays, so the box shadow is still rounded. Elevation would
    // cast no shadow from a transparent box.
    style: { ...flat, backgroundColor: 'transparent', borderWidth: 0, elevation: 0 },
    fill: <Fill radii={radii} color={color} stroke={stroke} strokeWidth={strokeWidth} />,
  };
}

export function Squircle({ style, children, ...rest }: ViewProps) {
  const box = squircle(style);
  return (
    <View style={box.style} {...rest}>
      {box.fill}
      {children}
    </View>
  );
}

/** Style keys that belong to the box around a text field, not to its text. */
const BOX_KEYS = [
  'alignSelf', 'backgroundColor', 'borderColor', 'borderRadius', 'borderWidth', 'flex', 'flexGrow', 'flexShrink',
  'margin', 'marginBottom', 'marginHorizontal', 'marginLeft', 'marginRight', 'marginTop', 'marginVertical', 'width',
];

export function SquircleInput({ style, placeholderTextColor, ...rest }: TextInputProps) {
  const onDark = useOnDark();
  const entries = Object.entries(StyleSheet.flatten([style, onDark && dark.field]) ?? {});
  const box = Object.fromEntries(entries.filter(([key]) => BOX_KEYS.includes(key)));
  const text = Object.fromEntries(entries.filter(([key]) => !BOX_KEYS.includes(key)));
  return (
    <Squircle style={box}>
      <SmoothInput style={text} placeholderTextColor={onDark ? colors.onDarkSoft : placeholderTextColor} {...rest} />
    </Squircle>
  );
}

const dark = themed(() => ({ field: { color: colors.onDark, backgroundColor: colors.surfaceDarkElevated, borderColor: colors.surfaceDarkElevated } }));
