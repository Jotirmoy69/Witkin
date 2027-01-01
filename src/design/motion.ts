/**
 * motion.ts — the single source of truth for how Witkin moves.
 *
 * Springs are critically damped by default (no bounce). Bounce is only used
 * after a gesture that carried momentum (a flick or a throw).
 */

import { Easing, ReduceMotion } from 'react-native-reanimated';

/** `duration` is the spring's perceptual duration in ms, not a fixed length. */
export const springs = {
  /** Finger lifts off a button. */
  release: { duration: 300, dampingRatio: 0.8 },
  /** Default for anything that moves on its own. */
  smooth: { duration: 350, dampingRatio: 1 },
  /** Sheets and dragged surfaces settling back. */
  sheet: { duration: 350, dampingRatio: 0.86 },
  /** A heart filling: the one tap that is allowed to bounce. */
  pop: { duration: 450, dampingRatio: 0.45 },
  /** The Dynamic Island growing and shrinking: a long glide with barely any bounce. */
  island: { duration: 800, dampingRatio: 0.8 },
  /** What is inside the island, a touch livelier than its shell. */
  islandContent: { duration: 800, dampingRatio: 0.65 },
} as const;

export const timings = {
  press: { duration: 90, easing: Easing.out(Easing.quad) },
  exit: { duration: 220, easing: Easing.out(Easing.cubic) },
  /** Cross-fades stay on when the system asks for reduced motion. */
  fade: { duration: 200, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never },
} as const;

/** How far past the release point a flick would travel (px, from px/s). */
export function project(velocity: number, decelerationRate = 0.99) {
  'worklet';
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Progressive resistance past a boundary. */
export function rubberband(overshoot: number, dimension: number, constant = 0.55) {
  'worklet';
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}
