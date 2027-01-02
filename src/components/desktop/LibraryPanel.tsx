/** LibraryPanel — your playlists, liked songs and artists, always at hand on the left. */

import { router, usePathname, type Href } from 'expo-router';
import { Heart, Library, ListPlus, Maximize2, PanelLeftClose, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { BarButton } from '@/components/desktop/BarButton';
import { LibraryRow } from '@/components/desktop/LibraryRow';
import { AppendToJamSheet, useJamQueueOpen } from '@/components/jam/AppendToJam';
import { Artwork } from '@/components/ui/Artwork';
import { Chip } from '@/components/ui/Chip';
import { PressableScale } from '@/components/ui/PressableScale';
import { ScrollFade } from '@/components/ui/ScrollFade';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { useLibraryStore } from '@/store/libraryStore';
import { useLikesStore } from '@/store/likesStore';
import { useShellStore } from '@/store/shellStore';
import type { Playlist } from '@/types';

type Filter = 'playlists' | 'artists';
const COVER = 48;
const songs = (count: number) => `${count} ${count === 1 ? 'song' : 'songs'}`;

/** `fixed`: too narrow a window to unfold in, so its button opens the library page instead. */
export function LibraryPanel({ collapsed, fixed }: { collapsed: boolean; fixed: boolean }) {
  const pathname = usePathname();
  const playlists = useLibraryStore((s) => s.playlists);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const liked = useLikesStore((s) => s.songs);
  const artists = useLikesStore((s) => s.artists);
  const setCollapsed = useShellStore((s) => s.setCollapsed);
  const [filter, setFilter] = useState<Filter | null>(null);
  const inJam = useJamQueueOpen();
  const [appending, setAppending] = useState(false);

  const ordered = [...playlists].sort((a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false));
  const open = (href: Href) => () => router.navigate(href);
  const create = () => {
    const made = createPlaylist('New Playlist');
    if (made) router.navigate({ pathname: '/playlist/[id]', params: { id: made.id } });
  };
  const cover = (list: Playlist) => list.cover ?? list.songs.find((s) => s.thumbnail)?.thumbnail ?? '';

  return (
    <View accessibilityLabel="Library" style={{ flex: 1 }}>
      {collapsed ? (
        <View style={{ alignItems: 'center', paddingVertical: spacing.sm }}>
          <BarButton label="Open Your Library" tip="below" size={40} onPress={fixed ? open('/library') : () => setCollapsed(false)}>
            <Library size={22} color={colors.body} />
          </BarButton>
        </View>
      ) : (
        <Animated.View entering={FadeIn.duration(180)} style={{ gap: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.base, paddingRight: spacing.xs }}>
            <PressableScale accessibilityRole="button" accessibilityLabel="Fold Your Library" onPress={() => setCollapsed(true)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <PanelLeftClose size={19} color={colors.body} />
              <Text variant="titleSm" numberOfLines={1}>
                Your Library
              </Text>
            </PressableScale>
            {inJam ? (
              <BarButton label="Append Playlist in Jam" tip="below" onPress={() => setAppending(true)}>
                <ListPlus size={19} color={colors.body} />
              </BarButton>
            ) : null}
            <BarButton label="New playlist" tip="below" onPress={create}>
              <Plus size={19} color={colors.body} />
            </BarButton>
            <BarButton label="Open library page" tip="below" tipEnd onPress={open('/library')}>
              <Maximize2 size={16} color={colors.body} />
            </BarButton>
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.xs, paddingHorizontal: spacing.sm }}>
            {(['playlists', 'artists'] as const).map((id) => (
              <Chip key={id} label={id === 'playlists' ? 'Playlists' : 'Artists'} active={filter === id} onPress={() => setFilter(filter === id ? null : id)} style={{ paddingVertical: 6, paddingHorizontal: 12 }} />
            ))}
          </View>
        </Animated.View>
      )}

      <ScrollFade color={colors.canvas}>
        {(fade) => (
          <ScrollView {...fade} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.xs, paddingBottom: spacing.sm }}>
            {filter !== 'artists' ? (
              <>
                <LibraryRow
                  id="liked"
                  title="Liked songs"
                  note={songs(liked.length)}
                  collapsed={collapsed}
                  here={pathname === '/liked'}
                  onOpen={open('/liked')}
                  songs={() => liked}
                  art={
                    <View style={{ width: COVER, height: COVER, borderRadius: rounded.sm, backgroundColor: colors.canvasDeep, alignItems: 'center', justifyContent: 'center' }}>
                      <Heart size={20} color={colors.onDark} fill={colors.onDark} />
                    </View>
                  }
                />
                {ordered.map((list) => (
                  <LibraryRow
                    key={list.id}
                    id={`playlist:${list.id}`}
                    title={list.name}
                    note={`Playlist · ${songs(list.songs.length)}`}
                    pinned={list.pinned}
                    collapsed={collapsed}
                    here={pathname === `/playlist/${list.id}`}
                    onOpen={open({ pathname: '/playlist/[id]', params: { id: list.id } })}
                    songs={() => list.songs}
                    art={<Artwork uri={cover(list)} size={COVER} radius={rounded.sm} />}
                  />
                ))}
              </>
            ) : null}
            {filter !== 'playlists'
              ? artists.map((artist) => (
                  <LibraryRow
                    key={artist.id}
                    id={`artist:${artist.id}`}
                    title={artist.name}
                    note="Artist"
                    collapsed={collapsed}
                    here={pathname === `/artist/${artist.id}`}
                    onOpen={open({ pathname: '/artist/[id]', params: { id: artist.id } })}
                    art={<Artwork uri={artist.image} size={COVER} radius={COVER / 2} />}
                  />
                ))
              : null}
            {filter === 'artists' && artists.length === 0 ? (
              <Text variant="bodySm" color="muted" style={{ padding: spacing.sm }}>
                Like an artist and they show up here.
              </Text>
            ) : null}
          </ScrollView>
        )}
      </ScrollFade>
      <AppendToJamSheet visible={appending} onClose={() => setAppending(false)} />
    </View>
  );
}
