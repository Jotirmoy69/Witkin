/**
 * ThemeReveal for the Windows app: the browser holds a picture of the old theme, and the
 * new one, already live, opens over it as a circle out of the switch.
 */

import { type ReactNode } from 'react';

import { colors } from '@/design/tokens';
import { desktop } from '@/desktop/bridge';
import { pointer, SHELL } from '@/desktop/shell';
import { useStudioStore } from '@/store/studioStore';

const flip = () => useStudioStore.getState().toggleDarkMode();

/** Windows draws the strip behind its buttons, over the page, so it changes as the circle gets there. */
let holdFrame = false;
export function paintFrame() {
  if (!holdFrame) desktop?.frame(colors.frame, colors.ink);
}

/** The middle of the switch, which has the focus once it is pressed by mouse or by key. */
function origin() {
  const pressed = document.activeElement?.closest('[role="switch"]')?.getBoundingClientRect();
  return pressed ? { x: pressed.x + pressed.width / 2, y: pressed.y + pressed.height / 2 } : pointer;
}

let latest: ViewTransition | null = null;

/** Flip the theme, opening it from the switch. Phones pass the touch; a mouse leaves none. */
export function switchTheme(_x: number, _y: number) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return flip();

  const { x, y } = origin();
  const reach = (toX: number, toY: number) => Math.hypot(toX - x, toY - y);
  const radius = Math.max(reach(0, 0), reach(innerWidth, 0), reach(0, innerHeight), reach(innerWidth, innerHeight));
  const buttons = reach(innerWidth - SHELL.windowButtons / 2, SHELL.top / 2) / radius;

  holdFrame = true;
  // The browser takes no clicks while this runs; a second press by key ends it and opens the next.
  const transition = document.startViewTransition(async () => {
    flip();
    // Nothing is drawn in here, so a frame would never come; React is done by the next task.
    await new Promise((done) => setTimeout(done));
  });
  latest = transition;
  const release = () => {
    if (latest !== transition || !holdFrame) return;
    holdFrame = false;
    paintFrame();
  };

  transition.ready
    .then(() => {
      const circle = document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 550, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both', pseudoElement: '::view-transition-new(root)' },
      );
      const watch = () => {
        const progress = circle.effect?.getComputedTiming().progress ?? 1;
        if (progress >= buttons) release();
        else if (latest === transition) requestAnimationFrame(watch);
      };
      watch();
    })
    // Skipped, as when the window is hidden: the theme has changed all the same.
    .catch(() => {});
  void transition.finished.finally(release);
}

export const ThemeReveal = ({ children }: { children: ReactNode }) => children;
