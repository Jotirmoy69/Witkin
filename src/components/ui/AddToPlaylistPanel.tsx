/**
 * AddToPlaylistPanel — tick the playlists a song belongs in. A tap adds or
 * removes at once; "New playlist" opens in place. "downloaded" is not listed:
 * only downloading puts a song there.
 */

import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Check, ChevronLeft, Music2, Plus } from 'lucide-react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight, LinearTransition, ZoomIn } from 'react-native-reanimated';

import { Artwork } from '@/components/ui/Artwork';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { ScrollFade } from '@/components/ui/ScrollFade';
import { Squircle, SquircleInput } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing, themed } from '@/design/tokens';
import { DOWNLOADED_PLAYLIST_ID, useLibraryStore } from '@/store/libraryStore';
import type { Playlist, Song } from '@/types';

export interface AddToPlaylistPanelProps {
  song: Song;
  onBack: () => void;
  onDone: () => void;
}

const TILE = 48;
const layout = LinearTransition.duration(250);

export function AddToPlaylistPanel({ song, onBack, onDone }: AddToPlaylistPanelProps) {
  const { height } = useWindowDimensions();
  const allPlaylists = useLibraryStore((s) => s.playlists);
  const addToPlaylist = useLibraryStore((s) => s.addToPlaylist);
  const removeFromPlaylist = useLibraryStore((s) => s.removeFromPlaylist);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');

  const playlists = allPlaylists.filter((p) => p.id !== DOWNLOADED_PLAYLIST_ID);

  const toggle = (playlist: Playlist, has: boolean) =>
    has ? removeFromPlaylist(playlist.id, song.id) : addToPlaylist(playlist.id, song);

  const create = () => {
    const playlist = createPlaylist(name.trim() || 'New Playlist');
    if (playlist) addToPlaylist(playlist.id, song);
    setName('');
    setCreating(false);
  };

  return (
    <Animated.View entering={FadeInRight.duration(220)} style={{ paddingHorizontal: spacing.base, gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={10}
          onPress={onBack}
          style={[styles.round, { backgroundColor: colors.surfaceDarkElevated }]}>
          <ChevronLeft size={20} color={colors.onDark} />
        </PressableScale>
        <Text variant="titleMd" color="onDark" style={{ flex: 1, textAlign: 'center' }}>
          Add to playlist
        </Text>
        <View style={styles.round} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs }}>
        <Artwork uri={song.thumbnail} size={TILE} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="titleSm" color="onDark" numberOfLines={1}>
            {song.title}
          </Text>
          <Text variant="caption" color="muted" numberOfLines={1}>
            {song.artist}
          </Text>
        </View>
      </View>

      <Animated.View layout={layout}>
        {creating ? (
          <Animated.View entering={FadeIn.duration(200)} style={{ gap: spacing.xs }}>
            <SquircleInput
              value={name}
              onChangeText={setName}
              onSubmitEditing={create}
              returnKeyType="done"
              placeholder="Playlist name"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Playlist name"
              autoFocus
              style={{
                color: colors.ink,
                backgroundColor: colors.canvas,
                borderRadius: rounded.md,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.sm,
                fontFamily: fonts.interRegular,
                fontSize: 15, letterSpacing: -0.23,
              }}
            />
            <Button label="Create & add" variant="secondary" onPress={create} fullWidth />
          </Animated.View>
        ) : (
          <PressableScale accessibilityRole="button" accessibilityLabel="New playlist" onPress={() => setCreating(true)} style={styles.row}>
            <Squircle style={[styles.tile, { backgroundColor: colors.surfaceDarkElevated }]}>
              <Plus size={22} color={colors.onDark} />
            </Squircle>
            <Text variant="titleSm" color="onDark">
              New playlist
            </Text>
          </PressableScale>
        )}
      </Animated.View>

      <Animated.View layout={layout}>
        <ScrollFade color={colors.canvasDeep}>
          {(fade) => (
            <ScrollView {...fade} style={{ maxHeight: height * 0.34 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {playlists.length === 0 ? (
                <Text variant="bodySm" color="muted" style={{ paddingVertical: spacing.base, textAlign: 'center' }}>
                  Your playlists will show up here.
                </Text>
              ) : (
                playlists.map((playlist, i) => {
                  const has = playlist.songs.some((s) => s.id === song.id);
                  const count = playlist.songs.length;
                  return (
                    <Animated.View key={playlist.id} entering={FadeInDown.duration(240).delay(Math.min(i, 6) * 40)} layout={layout}>
                      <PressableScale
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: has }}
                        accessibilityLabel={playlist.name}
                        onPress={() => toggle(playlist, has)}
                        scale={0.98}
                        style={styles.row}>
                        {playlist.songs[0]?.thumbnail ? (
                          <Artwork uri={playlist.songs[0].thumbnail} size={TILE} />
                        ) : (
                          <Squircle style={[styles.tile, { backgroundColor: colors.surfaceDarkElevated }]}>
                            <Music2 size={20} color={colors.onDarkSoft} />
                          </Squircle>
                        )}
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text variant="titleSm" color="onDark" numberOfLines={1}>
                            {playlist.name}
                          </Text>
                          <Text variant="caption" color="muted">
                            {count === 1 ? '1 song' : `${count} songs`}
                          </Text>
                        </View>
                        <View style={[styles.round, styles.check, has && { backgroundColor: colors.surfaceCard, borderColor: colors.surfaceCard }]}>
                          {has ? (
                            <Animated.View entering={ZoomIn.springify().damping(14).stiffness(260)}>
                              <Check size={16} color={colors.ink} strokeWidth={3} />
                            </Animated.View>
                          ) : null}
                        </View>
                      </PressableScale>
                    </Animated.View>
                  );
                })
              )}
            </ScrollView>
          )}
        </ScrollFade>
      </Animated.View>

      <Animated.View layout={layout}>
        <Button label="Done" variant="secondary" onPress={onDone} fullWidth />
      </Animated.View>
    </Animated.View>
  );
}

const styles = themed(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs } as const,
  tile: { width: TILE, height: TILE, borderRadius: rounded.md, alignItems: 'center', justifyContent: 'center' } as const,
  round: { width: 32, height: 32, borderRadius: rounded.full, alignItems: 'center', justifyContent: 'center' } as const,
  check: { width: 26, height: 26, borderWidth: 1.5, borderColor: colors.onDarkSoft } as const,
}));

export default AddToPlaylistPanel;
