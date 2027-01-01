/**
 * KeyboardLift — floats its child up on a spring while the keyboard is open,
 * and sets it down again when the keyboard goes.
 *
 * The app draws edge to edge, so Android does not resize the window for us.
 */

import { useEffect, useRef } from 'react';
import { Dimensions, Keyboard, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { springs } from '@/design/motion';
import { rounded, spacing } from '@/design/tokens';

export function KeyboardLift({
  children,
  over,
  onChange,
}: {
  children: React.ReactNode;
  /** The card comes to rest centred on this view, or just above the keyboard. */
  over?: React.RefObject<View | null>;
  onChange?: (lifted: boolean) => void;
}) {
  // Measured on the outer view, which never moves, so the sum stays right.
  const place = useRef<View>(null);
  const y = useSharedValue(0);
  const lift = useSharedValue(0);
  const { top: statusBar, bottom } = useSafeAreaInsets();

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (e) => {
      place.current?.measureInWindow((_x, top, _width, height) => {
        // Some phones leave the navigation bar out of the keyboard's position, so
        // also work it out from its height and take whichever is higher up.
        const keyboardTop = Math.min(e.endCoordinates.screenY, Dimensions.get('screen').height - e.endCoordinates.height - bottom);
        const clear = keyboardTop - spacing.sm - (top + height);
        const rise = (to: number) => {
          y.value = withSpring(Math.min(0, to), springs.sheet);
          lift.value = withSpring(1, springs.smooth);
          onChange?.(true);
        };
        const target = over?.current;
        if (!target) return rise(clear);
        // Centre the card (less its bottom margin) on the view it floats over.
        target.measureInWindow((_tx, overTop, _tw, overHeight) => {
          const onto = overTop + overHeight / 2 - (top + (height - spacing.base) / 2);
          // Never off the top: on a scrolled page the view underneath may be out of sight.
          rise(Math.min(clear, Math.max(onto, statusBar + spacing.sm - top)));
        });
      });
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      // Back closes the keyboard but leaves the field focused; let it go too.
      Keyboard.dismiss();
      y.value = withSpring(0, springs.smooth);
      lift.value = withSpring(0, springs.smooth);
      onChange?.(false);
    });
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [onChange, over, y, lift, statusBar, bottom]);

  const move = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scale: 1 + lift.value * 0.02 }] }));
  const shadow = useAnimatedStyle(() => ({ opacity: lift.value }));

  return (
    <View ref={place} collapsable={false}>
      <Animated.View style={move}>
        <Animated.View pointerEvents="none" style={[styles.shadow, shadow]} />
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Stops short of the card's bottom margin, so the shadow hugs the card.
  shadow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: spacing.base,
    borderRadius: rounded.xl,
    boxShadow: '0px 18px 40px rgba(0, 0, 0, 0.22)',
  },
});
