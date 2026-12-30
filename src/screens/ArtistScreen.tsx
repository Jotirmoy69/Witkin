/**
 * ArtistScreen — an artist from YouTube Music: header, follow, top songs,
 * albums, singles and similar artists. The `id` is a browse ID, or "find" with
 * the song whose artist is wanted.
 */

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Play, Radio, Shuffle } from 'lucide-react-native';

import { toSong } from '@/api/youtube';
import { Artwork } from '@/components/ui/Artwork';
import { BrowsePage } from '@/components/ui/BrowsePage';
import { Button, IconButton } from '@/components/ui/Button';
import { HeartPop } from '@/components/ui/HeartPop';
import { MediaCard } from '@/components/ui/MediaCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Shelf } from '@/components/ui/Shelf';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { useBrowse } from '@/hooks/useBrowse';
import { useSongActions } from '@/hooks/useSongActions';
import { shuffled } from '@/lib/utils';
import { findArtistId, getArtist, getReleases, type AlbumSummary, type ArtistPage, type MoreLink } from '@/sources/youtubeBrowse';
import { useLikesStore } from '@/store/likesStore';
import { toast } from '@/store/toastStore';

const SONGS_SHOWN = 5;

export function ArtistScreen() {
  const { id, videoId, artist } = useLocalSearchParams<{ id: string; videoId?: string; artist?: string }>();
  const { data, error, retry } = useBrowse(`artist:${id}:${videoId ?? ''}:${artist ?? ''}`, async (signal) =>
    getArtist(id === 'find' ? await findArtistId({ videoId, artist }, signal) : id, signal),
  );

  return (
    <BrowsePage error={error} onRetry={retry} round>
      {data ? <Artist key={data.id} artist={data} /> : null}
    </BrowsePage>
  );
}

function Artist({ artist }: { artist: ArtistPage }) {
  const isFollowed = useLikesStore((s) => s.artists.some((a) => a.id === artist.id));
  const toggleFollow = useLikesStore((s) => s.toggleArtist);
  const { play, startRadio } = useSongActions();
  const [expanded, setExpanded] = useState(false);
  const songs = artist.topSongs.map(toSong);

  return (
    <>
      <View style={{ paddingHorizontal: spacing.base }}>
        <View style={{ alignItems: 'center', gap: spacing.xs, marginVertical: spacing.base }}>
          <Artwork uri={artist.image} size={128} radius={64} />
          <Text variant="displayMd" style={{ textAlign: 'center', marginTop: spacing.sm }}>
            {artist.name}
          </Text>
          {artist.subtitle ? (
            <Text variant="caption" color="muted">
              {artist.subtitle}
            </Text>
          ) : null}
          {artist.description ? <Description text={artist.description} /> : null}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
          {songs.length > 0 ? (
            <>
              <Button label="Play" icon={<Play size={16} color={colors.onPrimary} fill={colors.onPrimary} />} onPress={() => play(songs[0], songs)} />
              <IconButton
                label="Shuffle"
                onPress={() => {
                  const mixed = shuffled(songs);
                  play(mixed[0], mixed);
                }}>
                <Shuffle size={22} color={colors.body} />
              </IconButton>
              <IconButton label="Artist radio" onPress={() => void startRadio(songs[0])}>
                <Radio size={22} color={colors.body} />
              </IconButton>
            </>
          ) : null}
          <Button
            label={isFollowed ? 'Following' : 'Follow'}
            variant={isFollowed ? 'secondary' : 'outline'}
            icon={<HeartPop liked={isFollowed} size={16} color={colors.ink} />}
            onPress={() => toggleFollow(artist)}
          />
        </View>

        {songs.length > 0 ? (
          <SectionHeader
            title="Top songs"
            actionLabel={songs.length > SONGS_SHOWN ? (expanded ? 'Show less' : 'Show all') : undefined}
            onAction={() => setExpanded((v) => !v)}
          />
        ) : null}
      </View>

      {(expanded ? songs : songs.slice(0, SONGS_SHOWN)).map((song) => (
        <SongRow key={song.id} song={song} context={songs} />
      ))}

      <View style={{ marginTop: spacing.lg }}>
        <Releases title="Albums" items={artist.albums} more={artist.moreAlbums} />
        <Releases title="Singles & EPs" items={artist.singles} more={artist.moreSingles} />
        {artist.similar.length > 0 ? (
          <Shelf title="Fans also like">
            {artist.similar.map((other) => (
              <MediaCard
                key={other.id}
                round
                size={104}
                title={other.name}
                image={other.image}
                onPress={() => router.push({ pathname: '/artist/[id]', params: { id: other.id } })}
              />
            ))}
          </Shelf>
        ) : null}
      </View>
    </>
  );
}

/** A shelf of releases; "See all" swaps in the whole list. */
function Releases({ title, items, more }: { title: string; items: AlbumSummary[]; more?: MoreLink }) {
  const [all, setAll] = useState<AlbumSummary[]>();
  const [loading, setLoading] = useState(false);
  const list = all ?? items;
  if (list.length === 0) return null;

  const loadAll = () => {
    if (!more || loading) return;
    setLoading(true);
    getReleases(more)
      .then((found) => setAll(found.length > 0 ? found : items))
      .catch(() => toast.error('Check your internet connection and try again.'))
      .finally(() => setLoading(false));
  };

  return (
    <Shelf title={title} actionLabel={more && !all ? (loading ? 'Loading…' : 'See all') : undefined} onAction={loadAll}>
      {list.map((album) => (
        <MediaCard
          key={album.id}
          title={album.title}
          subtitle={[album.type, album.year].filter(Boolean).join(' · ')}
          image={album.artwork}
          onPress={() => router.push({ pathname: '/album/[id]', params: { id: album.id } })}
        />
      ))}
    </Shelf>
  );
}

function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Text
      variant="bodySm"
      color="body"
      numberOfLines={open ? undefined : 3}
      onPress={() => setOpen((v) => !v)}
      style={{ textAlign: 'center', maxWidth: 420 }}>
      {text}
    </Text>
  );
}

export default ArtistScreen;
