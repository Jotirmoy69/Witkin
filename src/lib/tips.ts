/** tips — what the Dynamic Island tells listeners about the app, one each time it opens. */

import { Download, Heart, ListMusic, ListOrdered, MoonStar, Timer, Users, type LucideIcon } from 'lucide-react-native';
import { Linking } from 'react-native';
import { router, type Href } from 'expo-router';

import { isDesktop } from '@/desktop/bridge';

export interface Tip {
  id: string;
  icon: LucideIcon;
  title: string;
  text: string;
  /** Takes the listener there; a tip about a gesture has nowhere to go. */
  action?: { label: string; run: () => void };
  /** Skipped for someone who already uses it. */
  unlessDark?: boolean;
}

const open = (label: string, href: string) => ({ label, run: () => router.navigate(href as Href) });

/** In the order they are told. An id is remembered once ticked, so never reuse one. */
export const TIPS: Tip[] = [
  {
    id: 'jam',
    icon: Users,
    title: 'Did you know Witkins has Jam?',
    text: 'Like Spotify Jam: you and your friends hear the same song together.',
    action: open('Open Jam', '/jam'),
  },
  {
    id: 'dark-mode',
    icon: MoonStar,
    title: 'Did you know there is a dark mode?',
    text: 'Easy on the eyes at night. The switch is in Studio, under Appearance.',
    action: open('Show me', '/studio'),
    unlessDark: true,
  },
  {
    id: 'instagram',
    icon: Heart,
    title: 'Have you followed @wizard.sense AKA Jotirmoy?',
    text: 'The maker of Witkins is on Instagram.',
    action: {
      label: 'Follow',
      run: () => void Linking.openURL('https://www.instagram.com/wizard.sense/').catch((error: unknown) => console.warn('Could not open Instagram', error)),
    },
  },
  {
    id: 'import',
    icon: ListMusic,
    title: 'Coming from Spotify?',
    text: 'Bring your playlists with you. Studio has "Import from Spotify".',
    action: open('Show me', '/studio'),
  },
  {
    id: 'drag-queue',
    icon: ListOrdered,
    title: 'Did you know you can reorder the queue?',
    text: isDesktop ? 'Drag a song up or down to choose when it plays.' : 'Hold a song, then drag it to choose when it plays.',
  },
  {
    id: 'downloads',
    icon: Download,
    title: 'Did you know songs play offline?',
    text: 'Download one from its menu and it plays without internet.',
  },
  {
    id: 'sleep-timer',
    icon: Timer,
    title: 'Falling asleep to music?',
    text: 'The sleep timer in the full-size player stops it for you.',
  },
];
