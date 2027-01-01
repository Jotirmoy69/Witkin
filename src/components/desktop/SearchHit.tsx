/** The rows of the search dropdown: words to search for, and songs to play. */

import { Clock, EllipsisVertical, Play, Search } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { BarButton } from '@/components/desktop/BarButton';
import { AT_ONCE, onRightClick, touch, useHover } from '@/components/desktop/useHover';
import { Artwork } from '@/components/ui/Artwork';
import { LikeButton } from '@/components/ui/LikeButton';
import { usePressScale } from '@/components/ui/PressableScale';
import { SongMenu } from '@/components/ui/SongMenu';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import type { Song } from '@/types';

const COVER = 44;

/** `picked` by the arrow keys looks the same as under the pointer. */
function Row({ label, picked, onPress, onMenu, children, side }: { label: string; picked: boolean; onPress: () => void; onMenu?: () => void; children: (over: boolean) => ReactNode; side?: (over: boolean) => ReactNode }) {
  const { hover, over, handlers } = useHover();
  const press = usePressScale({ scale: 0.985, dim: 0.9 });
  const light = useAnimatedStyle(() => ({ opacity: picked ? 1 : hover.get() }));

  return (
    <Animated.View {...handlers} {...(onMenu ? onRightClick(onMenu) : null)} style={[{ flexDirection: 'row', alignItems: 'center', paddingRight: spacing.xxs }, press.animatedStyle]}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: rounded.sm + 2, backgroundColor: colors.accentFaint }, light]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: picked }}
        onPress={onPress}
        {...AT_ONCE}
        onPressIn={press.pressIn}
        onPressOut={press.pressOut}
        style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.xs }}>
        {children(over || picked)}
      </Pressable>
      {side?.(over || picked)}
    </Animated.View>
  );
}

/** What was typed stands out from what it would become. */
export function WordsHit({ words, typed, past, picked, onPress }: { words: string; typed: string; past?: boolean; picked: boolean; onPress: () => void }) {
  const Icon = past ? Clock : Search;
  const starts = typed !== '' && words.toLowerCase().startsWith(typed.toLowerCase());
  const split = starts ? typed.length : 0;

  return (
    <Row label={`Search for ${words}`} picked={picked} onPress={onPress}>
      {() => (
        <>
          <View style={{ width: COVER, height: 28, alignItems: 'center', justifyContent: 'center' }}>
            <Icon size={19} color={colors.body} />
          </View>
          <Text variant="bodyMd" color={split ? 'body' : 'ink'} numberOfLines={1} style={{ flex: 1 }}>
            {split ? (
              <Text variant="titleSm" style={{ fontWeight: '700' }}>
                {words.slice(0, split)}
              </Text>
            ) : null}
            {words.slice(split)}
          </Text>
        </>
      )}
    </Row>
  );
}

export function SongHit({ song, picked, onPress }: { song: Song; picked: boolean; onPress: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <Row
        label={`Play ${song.title} by ${song.artist}`}
        picked={picked}
        onPress={onPress}
        onMenu={() => setMenuOpen(true)}
        side={(over) => (
          <>
            <View style={{ opacity: touch || over || menuOpen ? 1 : 0 }}>
              <BarButton label={`More options for ${song.title}`} size={30} tipEnd onPress={() => setMenuOpen(true)}>
                <EllipsisVertical size={16} color={colors.body} />
              </BarButton>
            </View>
            <LikeButton song={song} size={18} />
          </>
        )}>
        {(over) => (
          <>
            <View>
              <Artwork uri={song.thumbnail} size={COVER} radius={rounded.xs + 2} />
              {over ? (
                <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', borderRadius: rounded.xs + 2, backgroundColor: colors.scrim }}>
                  <Play size={18} color={colors.onDark} fill={colors.onDark} />
                </View>
              ) : null}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="titleSm" numberOfLines={1}>
                {song.title}
              </Text>
              <Text variant="caption" color="body" numberOfLines={1}>
                {`Song • ${song.artist}`}
              </Text>
            </View>
          </>
        )}
      </Row>
      <SongMenu song={song} visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
