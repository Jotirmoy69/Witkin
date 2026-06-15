/**
 * navItems — the shared navigation model used by both the desktop NavRail and
 * the mobile bottom tab bar, so the two stay in sync.
 */

import { House, Layers, Library, Search } from 'lucide-react-native';

export interface NavItem {
  /** route path for expo-router navigation */
  href: '/' | '/search' | '/library' | '/studio';
  label: string;
  icon: typeof House;
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Home', icon: House },
  { href: '/search', label: 'Search', icon: Search },
  { href: '/library', label: 'Your Library', icon: Library },
  { href: '/studio', label: 'Studio', icon: Layers },
];

/** Normalise a pathname to the matching nav href. */
export function activeHref(pathname: string): NavItem['href'] {
  if (pathname.startsWith('/search')) return '/search';
  if (pathname.startsWith('/library')) return '/library';
  if (pathname.startsWith('/studio')) return '/studio';
  return '/';
}
