/** LikeButton — the heart that adds a song to Liked, or takes it out. */

import { haptics } from '@/lib/haptics';
import { IconButton } from '@/components/ui/Button';
import { HeartPop } from '@/components/ui/HeartPop';
import { colors } from '@/design/tokens';
import { useLikesStore } from '@/store/likesStore';
import type { Song } from '@/types';

export function LikeButton({ song, size = 22, onDark }: { song: Song; size?: number; onDark?: boolean }) {
  const liked = useLikesStore((s) => s.songs.some((item) => item.id === song.id));
  const toggleSong = useLikesStore((s) => s.toggleSong);

  return (
    <IconButton label={liked ? `Unlike ${song.title}` : `Like ${song.title}`} size={size + 14} onPress={() => {
      if (liked) haptics.selection();
      else haptics.success();
      toggleSong(song);
    }}>
      {/* Keyed by song, so skipping to an already liked one does not pop. */}
      <HeartPop key={song.id} liked={liked} size={size} color={onDark ? colors.onDark : colors.ink} idleColor={onDark ? colors.onDarkSoft : colors.body} />
    </IconButton>
  );
}
