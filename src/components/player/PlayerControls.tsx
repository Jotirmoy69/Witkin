/**
 * PlayerControls — the transport row (shuffle · prev · play/pause · next ·
 * repeat). Store-driven so it can be dropped anywhere. Repeat shows a "1" badge
 * in repeat-one mode; shuffle/repeat tint accent when active.
 */

import { View } from 'react-native';
import { Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react-native';

import { IconButton } from '@/components/ui/Button';
import { IconSwap } from '@/components/ui/IconSwap';
import { colors, rounded, sizes } from '@/design/tokens';
import { usePlayerStore } from '@/store/playerStore';

export function PlayerControls() {
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeat = usePlayerStore((s) => s.repeat);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <IconButton label="Shuffle" active={shuffle} onPress={toggleShuffle}>
        <Shuffle size={22} color={shuffle ? colors.accent : colors.body} />
      </IconButton>

      <IconButton label="Previous" onPress={previous}>
        <SkipBack size={30} color={colors.ink} fill={colors.ink} />
      </IconButton>

      <IconButton
        label={isPlaying ? 'Pause' : 'Play'}
        size={sizes.playButton}
        onPress={togglePlay}
        style={{ backgroundColor: colors.ink, borderRadius: rounded.full }}>
        <IconSwap id={isPlaying ? 'pause' : 'play'}>
          {isPlaying ? (
            <Pause size={30} color={colors.onPrimary} fill={colors.onPrimary} />
          ) : (
            <Play size={30} color={colors.onPrimary} fill={colors.onPrimary} style={{ marginLeft: 2 }} />
          )}
        </IconSwap>
      </IconButton>

      <IconButton label="Next" onPress={next}>
        <SkipForward size={30} color={colors.ink} fill={colors.ink} />
      </IconButton>

      <IconButton label={`Repeat ${repeat}`} active={repeat !== 'off'} onPress={cycleRepeat}>
        {repeat === 'one' ? <Repeat1 size={22} color={colors.accent} /> : <Repeat size={22} color={repeat === 'all' ? colors.accent : colors.body} />}
      </IconButton>
    </View>
  );
}

export default PlayerControls;
