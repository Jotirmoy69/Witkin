/**
 * AlbumScreen — an album from YouTube Music: header, play, shuffle, radio and
 * the track list. The `id` is a browse ID, or "find" with the song whose album
 * is wanted.
 */

import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Play, Radio, Shuffle } from 'lucide-react-native';

import { toSong } from '@/api/youtube';
import { Artwork } from '@/components/ui/Artwork';
import { BrowsePage } from '@/components/ui/BrowsePage';
import { Button, IconButton } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { useBrowse } from '@/hooks/useBrowse';
import { useSongActions } from '@/hooks/useSongActions';
import { shuffled } from '@/lib/utils';
import { findAlbumId, getAlbum, type AlbumPage } from '@/sources/youtubeBrowse';

export function AlbumScreen() {
  const { id, videoId, title, artist } = useLocalSearchParams<{ id: string; videoId?: string; title?: string; artist?: string }>();
  const { data, error, retry } = useBrowse(`album:${id}:${videoId ?? ''}:${title ?? ''}:${artist ?? ''}`, async (signal) =>
    getAlbum(id === 'find' ? await findAlbumId({ videoId, title, artist }, signal) : id, signal),
  );

  return (
    <BrowsePage error={error} onRetry={retry}>
      {data ? <Album album={data} /> : null}
    </BrowsePage>
  );
}

function Album({ album }: { album: AlbumPage }) {
  const { play, startRadio } = useSongActions();
  const songs = album.tracks.map(toSong);
  const openArtist = () =>
    router.push({ pathname: '/artist/[id]', params: album.artistId ? { id: album.artistId } : { id: 'find', artist: album.artist } });

  return (
    <>
      <View style={{ paddingHorizontal: spacing.base }}>
        <View style={{ alignItems: 'center', gap: spacing.xs, marginVertical: spacing.base }}>
          <Artwork uri={album.artwork} size={200} />
          <Text variant="displayMd" style={{ textAlign: 'center', marginTop: spacing.sm }}>
            {album.title}
          </Text>
          {album.artist ? (
            <PressableScale accessibilityRole="link" accessibilityLabel={`Go to ${album.artist}`} hitSlop={8} onPress={openArtist}>
              <Text variant="titleSm" color="body">
                {album.artist}
              </Text>
            </PressableScale>
          ) : null}
          <Text variant="caption" color="muted">
            {[album.type, album.year, `${songs.length} ${songs.length === 1 ? 'song' : 'songs'}`].filter(Boolean).join(' · ')}
          </Text>
          {album.description ? (
            <Text variant="bodySm" color="body" numberOfLines={3} style={{ textAlign: 'center', maxWidth: 420 }}>
              {album.description}
            </Text>
          ) : null}
        </View>

        {songs.length > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.base }}>
            <Button label="Play" icon={<Play size={16} color={colors.onPrimary} fill={colors.onPrimary} />} onPress={() => play(songs[0], songs)} />
            <Button
              label="Shuffle"
              variant="outline"
              icon={<Shuffle size={16} color={colors.ink} />}
              onPress={() => {
                const mixed = shuffled(songs);
                play(mixed[0], mixed);
              }}
            />
            <IconButton label="Album radio" onPress={() => void startRadio(songs[0])}>
              <Radio size={22} color={colors.body} />
            </IconButton>
          </View>
        ) : null}
      </View>

      {songs.map((song, i) => (
        <SongRow key={`${song.id}-${i}`} song={song} context={songs} index={i + 1} />
      ))}
    </>
  );
}

export default AlbumScreen;
