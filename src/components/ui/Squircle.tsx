/**
 * Squircle — Apple's continuous corners. iOS draws them itself (`borderCurve`);
 * Android only has circular corners, so there the background and border of a
 * large box are painted as an SVG path behind its content. An SVG is drawn into
 * a bitmap on the UI thread, so a small box, where the two curves are within
 * half a dp of each other, gets circular corners of the closest radius instead.
 *
 *  · <Squircle style={…}>   a View with continuous corners
 *  · squircle(style)        the same for another component: give it `style`,
 *                           and render `fill` as its first child
 *  · <SquircleInput …>      a SmoothInput in a squircle box
 */

import { getSvgPath } from 'figma-squircle';
import { memo, useState } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type TextInputProps, type ViewProps, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useOnDark } from '@/components/ui/onDark';
import { SmoothInput } from '@/components/ui/SmoothInput';
import { colors, themed } from '@/design/tokens';

/** As soft as it goes: no circular arc, the curve eases in along the whole corner. */
const SMOOTHING = 1;
/** `rounded.pill` and `rounded.full`: capsules and circles stay round. */
const CAPSULE = 999;

/** A circular corner this much larger is the closest one to the squircle. */
export const ROUND_FIT = 1.06;
/** Boxes with a shorter side, or a smaller radius, than these get circular corners on Android. */
const SMALL_SIDE = 68;
const SMALL_RADIUS = 12;

type Radii = { topLeft: number; topRight: number; bottomLeft: number; bottomRight: number };

/** Lists repeat a few sizes, so each path is worked out once. */
const paths = new Map<string, string>();

export function squirclePath(width: number, height: number, radii: Radii) {
  const key = [width, height, radii.topLeft, radii.topRight, radii.bottomLeft, radii.bottomRight].join();
  let path = paths.get(key);
  if (!path) {
    path = drawPath(width, height, radii);
    if (paths.size >= 200) paths.clear();
    paths.set(key, path);
  }
  return path;
}

function drawPath(width: number, height: number, radii: Radii) {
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

interface FillProps extends Radii {
  color: string;
  stroke: string;
  strokeWidth: number;
  /** Known from the style, which saves measuring first. */
  width?: number;
  height?: number;
}

type Size = { width: number; height: number };

const Fill = memo(function Fill({ topLeft, topRight, bottomLeft, bottomRight, color, stroke, strokeWidth, width, height }: FillProps) {
  const curved = Math.max(topLeft, topRight, bottomLeft, bottomRight) > SMALL_RADIUS;
  const large = (box: Size) => (curved && Math.min(box.width, box.height) >= SMALL_SIDE ? box : null);
  // Set only for a large box; a small one never renders a second time.
  const [size, setSize] = useState<Size | null>(() => large({ width: width ?? 0, height: height ?? 0 }));

  const measure = ({ width: w, height: h }: Size) => {
    const next = large({ width: w, height: h });
    setSize((now) => (now && next && Math.abs(now.width - w) < 0.5 && Math.abs(now.height - h) < 0.5 ? now : next));
  };

  // Circular corners until the size is known, so the box is never seen without its background.
  const round = {
    backgroundColor: color,
    borderColor: stroke,
    borderWidth: strokeWidth,
    borderTopLeftRadius: topLeft * ROUND_FIT,
    borderTopRightRadius: topRight * ROUND_FIT,
    borderBottomLeftRadius: bottomLeft * ROUND_FIT,
    borderBottomRightRadius: bottomRight * ROUND_FIT,
  };

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, size ? null : round]}
      onLayout={(e) => measure(e.nativeEvent.layout)}>
      {size ? (
        <Painted size={size} radii={{ topLeft, topRight, bottomLeft, bottomRight }} color={color} stroke={stroke} strokeWidth={strokeWidth} />
      ) : null}
    </View>
  );
});

function Painted({ size, radii, color, stroke, strokeWidth }: { size: Size; radii: Radii; color: string; stroke: string; strokeWidth: number }) {
  const inset = strokeWidth / 2;
  const d = squirclePath(size.width - strokeWidth, size.height - strokeWidth, {
    topLeft: Math.max(0, radii.topLeft - inset),
    topRight: Math.max(0, radii.topRight - inset),
    bottomLeft: Math.max(0, radii.bottomLeft - inset),
    bottomRight: Math.max(0, radii.bottomRight - inset),
  });
  const shape = (up: number) => (
    <Path
      d={d}
      transform={`translate(${inset} ${inset - up})`}
      fill={color}
      stroke={strokeWidth ? stroke : 'none'}
      strokeWidth={strokeWidth}
    />
  );

  // A corner's curve ends within twice its radius.
  const top = Math.ceil(2 * Math.max(radii.topLeft, radii.topRight) + strokeWidth) + 1;
  const bottom = Math.ceil(2 * Math.max(radii.bottomLeft, radii.bottomRight) + strokeWidth) + 1;
  // The parts overlap by 1dp to hide the seams, which a see-through colour would show.
  const splits = size.height > 1.5 * (top + bottom) && /^#[0-9a-f]{6}$/i.test(color);

  if (!splits) return <Svg style={StyleSheet.absoluteFill}>{shape(0)}</Svg>;

  // A tall box needs the SVG only at its ends, which keeps the bitmaps small.
  return (
    <>
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: top - 1,
          bottom: bottom - 1,
          backgroundColor: color,
          borderColor: stroke,
          borderLeftWidth: strokeWidth,
          borderRightWidth: strokeWidth,
        }}
      />
      <Svg style={{ position: 'absolute', left: 0, right: 0, top: 0, height: top }}>{shape(0)}</Svg>
      <Svg style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: bottom }}>{shape(size.height - bottom)}</Svg>
    </>
  );
}

const fixed = (value: unknown) => (typeof value === 'number' ? value : undefined);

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

  const width = fixed(flat.width);
  const height = fixed(flat.height);
  const small = largest <= SMALL_RADIUS || Math.min(width ?? SMALL_SIDE, height ?? SMALL_SIDE) < SMALL_SIDE;
  // A border would push the content in, so only a box without one can paint itself.
  if (small && !strokeWidth) {
    return {
      style: {
        ...flat,
        elevation: 0,
        borderWidth: 0,
        borderRadius: undefined,
        borderTopLeftRadius: radii.topLeft * ROUND_FIT,
        borderTopRightRadius: radii.topRight * ROUND_FIT,
        borderBottomLeftRadius: radii.bottomLeft * ROUND_FIT,
        borderBottomRightRadius: radii.bottomRight * ROUND_FIT,
      },
      fill: null,
    };
  }

  return {
    // The radius stays, so the box shadow is still rounded. Elevation would
    // cast no shadow from a transparent box.
    style: { ...flat, backgroundColor: 'transparent', borderWidth: 0, elevation: 0 },
    fill: <Fill {...radii} color={color} stroke={stroke} strokeWidth={strokeWidth} width={width} height={height} />,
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
