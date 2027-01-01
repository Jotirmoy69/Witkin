/**
 * Redraws what is inside when the theme changes. Colours are read while rendering, so a
 * screen has to mount again to pick them up. The navigators and the player stay put, so
 * the page you are on and the music carry on.
 */

import { Fragment, type ReactNode } from 'react';

import { useStudioStore } from '@/store/studioStore';

export function Redraw({ children }: { children: ReactNode }) {
  const dark = useStudioStore((s) => s.settings.darkMode);
  return <Fragment key={dark ? 'dark' : 'light'}>{children}</Fragment>;
}
