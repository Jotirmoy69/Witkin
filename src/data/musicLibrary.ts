import { featured, recentlyPlayed, recommended } from '@/data/catalog';
import type { Song } from '@/types';

export interface Album {
  id: string;
  title: string;
  artist: string;
  year: string;
  genre: string;
  artwork: string;
  description: string;
  tracks: Song[];
}

export interface Artist {
  id: string;
  name: string;
  bio: string;
  verified: boolean;
  image: string;
  topTracks: Song[];
  popularReleases: string[];
  similarArtists: string[];
}

export interface Device {
  id: string;
  name: string;
  kind: 'phone' | 'tablet' | 'laptop' | 'speaker' | 'car';
  status: 'active' | 'paused' | 'available';
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
}

export interface LyricLine {
  time: number;
  text: string;
}

function img(uri: string): string {
  return uri;
}

export const searchSuggestions = [
  'lofi sunrise',
  'late night drive',
  'acoustic session',
  'focus piano',
  'summer pop',
  'indie discovery',
];

export const albums: Album[] = [
  {
    id: 'album-quiet-hours',
    title: 'Quiet Hours',
    artist: 'Ludovico Einaudi',
    year: '2025',
    genre: 'Neo-classical',
    artwork: img('https://i.ytimg.com/vi/V1Pl8CzNzCw/hqdefault.jpg'),
    description: 'A soft-focus set built for long nights and deliberate listening.',
    tracks: [featured, recentlyPlayed[0], recentlyPlayed[1]],
  },
  {
    id: 'album-night-drive',
    title: 'Night Drive',
    artist: 'Post Malone',
    year: '2024',
    genre: 'Pop / Rap',
    artwork: img('https://i.ytimg.com/vi/TUVcZfQe-Kw/hqdefault.jpg'),
    description: 'Hook-heavy, road-ready tracks with a wide open chorus.',
    tracks: [recentlyPlayed[5], recommended[4], recommended[0]],
  },
  {
    id: 'album-skyline-echoes',
    title: 'Skyline Echoes',
    artist: 'David Kushner',
    year: '2024',
    genre: 'Alternative',
    artwork: img('https://i.ytimg.com/vi/DWcJFNfaw9c/hqdefault.jpg'),
    description: 'Atmospheric songs that lean into late-evening restraint.',
    tracks: [recentlyPlayed[3], recommended[1], recommended[2]],
  },
];

export const artists: Artist[] = [
  {
    id: 'artist-ludovico-einaudi',
    name: 'Ludovico Einaudi',
    bio: 'Piano-led ambient work that leaves room for silence.',
    verified: true,
    image: img('https://i.ytimg.com/vi/V1Pl8CzNzCw/hqdefault.jpg'),
    topTracks: [featured, recentlyPlayed[0], recentlyPlayed[1]],
    popularReleases: ['Quiet Hours'],
    similarArtists: ['Ólafur Arnalds', 'Max Richter'],
  },
  {
    id: 'artist-avicii',
    name: 'Avicii',
    bio: 'Bright electronic songwriting with a clean, emotional lift.',
    verified: true,
    image: img('https://i.ytimg.com/vi/4NRXx6U8ABQ/hqdefault.jpg'),
    topTracks: [recommended[0], recentlyPlayed[0], recommended[4]],
    popularReleases: ['Tim'],
    similarArtists: ['Kygo', 'Alesso'],
  },
  {
    id: 'artist-ed-sheeran',
    name: 'Ed Sheeran',
    bio: 'Compact pop writing and acoustic intimacy at scale.',
    verified: true,
    image: img('https://i.ytimg.com/vi/JGwWNGJdvx8/hqdefault.jpg'),
    topTracks: [recommended[1], recommended[2], recentlyPlayed[5]],
    popularReleases: ['Divide'],
    similarArtists: ['James Bay', 'Alec Benjamin'],
  },
];

export const devices: Device[] = [
  { id: 'device-phone', name: 'Elliot’s iPhone', kind: 'phone', status: 'active' },
  { id: 'device-tablet', name: 'Studio Tablet', kind: 'tablet', status: 'available' },
  { id: 'device-laptop', name: 'Desk Laptop', kind: 'laptop', status: 'paused' },
  { id: 'device-speaker', name: 'Living Room Speaker', kind: 'speaker', status: 'available' },
  { id: 'device-car', name: 'Car Bluetooth', kind: 'car', status: 'available' },
];

export const notifications: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'New releases are in',
    message: 'Three artists you follow dropped new tracks today.',
    time: '5m',
  },
  {
    id: 'notif-2',
    title: 'Download complete',
    message: 'Your "Late night drive" playlist is available offline.',
    time: '42m',
  },
  {
    id: 'notif-3',
    title: 'Playlist update',
    message: 'Discover Weekly refreshed with eight new songs.',
    time: '2h',
  },
];

export const stats = {
  totalListeningTime: '128h 44m',
  topSongs: ['Experience', 'The Nights', 'Sunflower'],
  topArtists: ['Ludovico Einaudi', 'Avicii', 'Ed Sheeran'],
  topAlbums: ['Quiet Hours', 'Night Drive', 'Skyline Echoes'],
  monthlyRecap: '23 new discoveries, 6 repeat obsessions, 4 playlist edits.',
  yearlyRecap: 'The year leaned ambient: slower songs, more focus, fewer skips.',
  listeningTrend: 'Most sessions begin after 9pm and peak on weekends.',
};

export const lyricBySongId: Record<string, LyricLine[]> = {
  V1Pl8CzNzCw: [
    { time: 0, text: 'The room leans quiet as the lights turn low.' },
    { time: 18, text: 'A single line moves through the static glow.' },
    { time: 36, text: 'We keep the pace soft and let the silence show.' },
    { time: 54, text: 'And the night keeps time with a steady pulse.' },
  ],
  '4NRXx6U8ABQ': [
    { time: 0, text: 'The engine hums and the streetlights drift.' },
    { time: 14, text: 'Every mile makes the city feel like a lift.' },
    { time: 28, text: 'We chase the horizon, never standing still.' },
    { time: 44, text: 'Keep the windows down and the music loud.' },
  ],
  DWcJFNfaw9c: [
    { time: 0, text: 'Morning edges in with a silver line.' },
    { time: 20, text: 'Every breath feels measured, every move aligned.' },
    { time: 38, text: 'Hold the moment gently, let the day unwind.' },
  ],
};
