/**
 * Redraws what is inside when the theme changes. Colours are read while rendering, so a
 * screen has to mount again to pick them up. The navigators and the player stay put, so
 * the page you are on and the music carry on.
 *
 * Only what is on show mounts at once; a screen behind it waits until it is opened, which
 * is most of what made the switch slow.
 */

import { Fragment, useEffect, useState, type ReactNode } from 'react';

import { useStudioStore } from '@/store/studioStore';

interface ScreenFocus {
  isFocused: () => boolean;
  addListener: (event: 'focus', callback: () => void) => () => void;
}

export function Redraw({ children, navigation }: { children: ReactNode; navigation?: ScreenFocus }) {
  // Focus is asked for while rendering, which the compiler would remember.
  'use no memo';
  const dark = useStudioStore((s) => s.settings.darkMode);
  const [drawn, setDrawn] = useState(dark);
  const [, setVisits] = useState(0);

  useEffect(() => navigation?.addListener('focus', () => setVisits((n) => n + 1)), [navigation]);

  if (drawn !== dark && (navigation?.isFocused() ?? true)) setDrawn(dark);

  return <Fragment key={drawn ? 'dark' : 'light'}>{children}</Fragment>;
}
