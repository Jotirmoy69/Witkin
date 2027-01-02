/** DesktopHomeScreen — Home in the desktop app: what you go back to, then shelves of things to play. */

import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { DesktopDiscovery } from '@/components/desktop/DesktopDiscovery';
import { HomeQuick } from '@/components/desktop/HomeQuick';
import { TextLink } from '@/components/desktop/TextLink';
import { Tile } from '@/components/desktop/Tile';
import { TileShelf } from '@/components/desktop/TileShelf';
import { useShowsPoster } from '@/components/ui/Artwork';
import { artistMixes } from '@/components/ui/HomeMixes';
import { ScrollFade } from '@/components/ui/ScrollFade';
import { SongMenu } from '@/components/ui/SongMenu';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { useTileWidth } from '@/hooks/useTileWidth';
import { useListeningStore } from '@/store/listeningStore';
import { usePlayerStore } from '@/store/playerStore';
import type { Song } from '@/types';

const GLOW = 340;
const RECENT = 12;

function greeting() {
  const hour = new Date().getHours();
  return hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

export function DesktopHomeScreen() {
  const minutes = useListeningStore((s) => Math.floor(s.totalSeconds / 60));

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      {/* The top has the glow, which is not one colour. */}
      <ScrollFade color={colors.canvas} edges="bottom">
        {(fade) => (
          <ScrollView {...fade} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.xl }}>
            <Glow />
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.base }}>
              <Text variant="displayMd" accessibilityRole="header">
                {greeting()}
              </Text>
              <View>
                <TextLink label="Open listening stats" variant="navLink" onPress={() => router.navigate('/stats')}>
                  {`${minutes.toLocaleString()} min listened`}
                </TextLink>
              </View>
            </View>
            <HomeQuick />
            <MadeForYou />
            <Recent />
            <DesktopDiscovery />
          </ScrollView>
        )}
      </ScrollFade>
    </View>
  );
}

/** The colours of the cover that is playing, spilling down from the top. */
function Glow() {
  const song = usePlayerStore((s) => s.currentSong() ?? s.recentlyPlayed[0]);
  const shown = useShowsPoster(song?.thumbnail);
  if (!song || !shown) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: GLOW, overflow: 'hidden' }}>
      <Animated.View key={song.id} entering={FadeIn.duration(700)} style={[StyleSheet.absoluteFill, { opacity: 0.45 }]}>
        <Image source={{ uri: song.thumbnail }} contentFit="cover" blurRadius={70} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <LinearGradient colors={[`${colors.canvas}33`, colors.canvas]} style={StyleSheet.absoluteFill} />
    </View>
  );
}

function MadeForYou() {
  const recents = usePlayerStore((s) => s.recentlyPlayed);
  const width = useTileWidth();
  const mixes = artistMixes(recents);
  if (mixes.size === 0) return null;
  return (
    <TileShelf title="Made for you">
      {[...mixes].map(([artist, song]) => (
        // One song; others like it follow by themselves.
        <Tile key={artist} id={`mix:${artist}`} title={`${artist} Mix`} subtitle={`Starts with ${song.title}`} image={song.thumbnail} width={width} songs={() => [song]} />
      ))}
    </TileShelf>
  );
}

function Recent() {
  const recents = usePlayerStore((s) => s.recentlyPlayed);
  const width = useTileWidth();
  const [menu, setMenu] = useState<Song | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  if (recents.length === 0) return null;
  return (
    <>
      <TileShelf title="Recently played" onSeeAll={recents.length > RECENT ? () => router.navigate('/history') : undefined}>
        {recents.slice(0, RECENT).map((song, i) => (
          <Tile
            key={song.id}
            id={`recent:${song.id}`}
            title={song.title}
            subtitle={song.artist}
            image={song.thumbnail}
            width={width}
            songs={() => recents.slice(i)}
            onMenu={() => {
              setMenu(song);
              setMenuOpen(true);
            }}
          />
        ))}
      </TileShelf>
      <SongMenu song={menu} visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

export default DesktopHomeScreen;
