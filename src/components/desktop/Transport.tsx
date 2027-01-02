/** Shuffle, previous, play, next and repeat, over the line of the song. */

import { Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react-native';
import { View } from 'react-native';

import { formatDuration } from '@/api/youtube';
import { BarButton } from '@/components/desktop/BarButton';
import { Scrubber } from '@/components/desktop/Scrubber';
import { WavePill } from '@/components/player/WavePill';
import { IconSwap } from '@/components/ui/IconSwap';
import { RollingText } from '@/components/ui/RollingText';
import { colors, spacing } from '@/design/tokens';
import { usePlayerStore } from '@/store/playerStore';

const REPEAT_LABEL = { off: 'Repeat this song', one: 'Repeat all', all: 'Turn repeat off' } as const;

export function Transport() {
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const pending = usePlayerStore((s) => s.pendingPlay);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeat = usePlayerStore((s) => s.repeat);
  const idle = usePlayerStore((s) => s.currentSong() === null);
  const { toggleShuffle, previous, togglePlay, next, cycleRepeat } = usePlayerStore.getState();

  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs }}>
        <BarButton label={shuffle ? 'Turn shuffle off' : 'Shuffle'} active={shuffle} nudge={{ id: 'shuffle', icon: Shuffle }} onPress={toggleShuffle}>
          <Shuffle size={17} color={shuffle ? colors.ink : colors.body} />
        </BarButton>
        <BarButton label="Previous" disabled={idle} onPress={previous}>
          <SkipBack size={19} color={colors.body} fill={colors.body} />
        </BarButton>
        <BarButton label={isPlaying ? 'Pause' : 'Play'} size={36} disabled={idle} onPress={togglePlay}>
          {(lively) => <WavePill size={36} playing={isPlaying} waiting={pending && !isPlaying} lively={lively} />}
        </BarButton>
        <BarButton label="Next" disabled={idle} onPress={next}>
          <SkipForward size={19} color={colors.body} fill={colors.body} />
        </BarButton>
        <BarButton label={REPEAT_LABEL[repeat]} active={repeat !== 'off'} nudge={{ id: 'repeat', icon: Repeat }} onPress={cycleRepeat}>
          <IconSwap id={repeat}>{repeat === 'one' ? <Repeat1 size={17} color={colors.ink} /> : <Repeat size={17} color={repeat === 'all' ? colors.ink : colors.body} />}</IconSwap>
        </BarButton>
      </View>
      <SongLine />
    </View>
  );
}

/** Apart from the buttons, as it draws again every second. */
function SongLine() {
  const position = usePlayerStore((s) => s.position);
  const duration = usePlayerStore((s) => s.duration);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const time = (seconds: number) => (
    <View style={{ width: 40 }}>
      <RollingText variant="caption" color="body" align="center">
        {formatDuration(seconds)}
      </RollingText>
    </View>
  );

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xxs }}>
      {time(position)}
      <View style={{ flex: 1 }}>
        <Scrubber
          label="Song position"
          value={duration > 0 ? position / duration : 0}
          step={duration > 0 ? 5 / duration : 0}
          onCommit={(v) => duration > 0 && seekTo(v * duration)}
          describe={(v) => formatDuration(v * duration)}
        />
      </View>
      {time(duration)}
    </View>
  );
}
