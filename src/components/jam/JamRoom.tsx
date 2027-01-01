/** JamRoom — the page while in a jam: who is here, what plays, and what comes next. */

import { router, type Href } from 'expo-router';
import { Minus, Pause, Play, Plus, SkipBack, SkipForward } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, Share, View } from 'react-native';

import { ReactionBar } from '@/components/jam/Reactions';
import { Artwork } from '@/components/ui/Artwork';
import { Button, IconButton } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Squircle } from '@/components/ui/Squircle';
import { Switch } from '@/components/ui/Switch';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, spacing } from '@/design/tokens';
import { haptics } from '@/lib/haptics';
import { useJamStore, type JamMember } from '@/store/jamStore';
import { usePlayerStore } from '@/store/playerStore';

const UP_NEXT = 6;

export function Card({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <Squircle
      style={{
        backgroundColor: colors.surfaceCard,
        borderRadius: rounded.xl,
        padding: spacing.base,
        gap: spacing.md,
        marginBottom: spacing.base,
        ...shadows.card,
      }}>
      {title ? (
        <Text variant="titleMd" accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {children}
    </Squircle>
  );
}

function Avatar({ member }: { member: JamMember }) {
  const initials = member.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  return (
    <View style={{ alignItems: 'center', width: 68, gap: 4 }}>
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 26,
          overflow: 'hidden',
          backgroundColor: colors.canvasDeep,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text variant="titleSm" color="onDark">
          {initials}
        </Text>
        {member.photo ? (
          <Image source={{ uri: member.photo }} style={{ position: 'absolute', width: 52, height: 52 }} />
        ) : null}
      </View>
      <Text variant="bodySm" numberOfLines={1}>
        {member.name.split(/\s+/)[0]}
      </Text>
      {member.host ? (
        <Text variant="captionUpper" color="muted">
          Host
        </Text>
      ) : null}
    </View>
  );
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function NowPlaying({ canControl }: { canControl: boolean }) {
  const { offline, isHost, fetching } = useJamStore();
  const guest = offline && !isHost;
  const song = usePlayerStore((s) => s.currentSong());
  const playing = usePlayerStore((s) => s.isPlaying || s.pendingPlay);
  const position = usePlayerStore((s) => s.position);
  const duration = usePlayerStore((s) => s.duration);
  const { togglePlay, next, previous, seekTo } = usePlayerStore.getState();

  if (fetching) {
    return (
      <Card title="Getting the song">
        <Text variant="bodySm" color="body">
          It is coming over from the host’s phone.
        </Text>
      </Card>
    );
  }

  if (!song) {
    return (
      <Card title="Nothing playing yet">
        <Text variant="bodySm" color="body">
          {guest ? 'Waiting for the host to play a song.' : offline ? 'Play a downloaded song and everyone hears it.' : 'Pick any song and everyone hears it.'}
        </Text>
        {guest ? null : (
          <Button label="Find a song" fullWidth onPress={() => router.navigate((offline ? '/library' : '/search') as Href)} />
        )}
      </Card>
    );
  }

  const press = (action: () => void) => () => {
    haptics.impact();
    action();
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.base }}>
        <Artwork uri={song.thumbnail} size={72} />
        <View style={{ flex: 1 }}>
          <Text variant="titleMd" numberOfLines={1}>
            {song.title}
          </Text>
          <Text variant="bodySm" color="muted" numberOfLines={1}>
            {song.artist}
          </Text>
        </View>
      </View>

      <View>
        <ProgressBar
          progress={duration > 0 ? position / duration : 0}
          onSeek={canControl ? (f) => seekTo(f * duration) : undefined}
          showThumb={canControl}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="bodySm" color="muted" style={{ fontVariant: ['tabular-nums'] }}>
            {clock(position)}
          </Text>
          <Text variant="bodySm" color="muted" style={{ fontVariant: ['tabular-nums'] }}>
            {clock(duration)}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xl, opacity: canControl ? 1 : 0.35 }}>
        <IconButton label="Previous song" disabled={!canControl} onPress={press(previous)}>
          <SkipBack size={26} color={colors.ink} fill={colors.ink} />
        </IconButton>
        <IconButton label={playing ? 'Pause' : 'Play'} size={64} disabled={!canControl} onPress={press(togglePlay)} style={{ backgroundColor: colors.accent }}>
          {playing ? <Pause size={28} color={colors.onPrimary} fill={colors.onPrimary} /> : <Play size={28} color={colors.onPrimary} fill={colors.onPrimary} />}
        </IconButton>
        <IconButton label="Next song" disabled={!canControl} onPress={press(next)}>
          <SkipForward size={26} color={colors.ink} fill={colors.ink} />
        </IconButton>
      </View>

      <ReactionBar />
    </Card>
  );
}

function UpNext({ canControl }: { canControl: boolean }) {
  const offline = useJamStore((s) => s.offline);
  const queue = usePlayerStore((s) => s.queue);
  const index = usePlayerStore((s) => s.currentIndex);
  const coming = queue.slice(index + 1, index + 1 + UP_NEXT);

  return (
    <Card title="Up next">
      {coming.length === 0 ? (
        <Text variant="bodySm" color="body">
          Nothing queued.
        </Text>
      ) : (
        coming.map((song, i) => (
          <Pressable
            key={`${song.id}-${i}`}
            accessibilityRole="button"
            accessibilityLabel={`Play ${song.title} for everyone`}
            disabled={!canControl}
            onPress={() => usePlayerStore.getState().playQueue(queue, index + 1 + i)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.md, opacity: pressed ? 0.5 : 1 })}>
            <Artwork uri={song.thumbnail} size={40} />
            <View style={{ flex: 1 }}>
              <Text variant="titleSm" numberOfLines={1}>
                {song.title}
              </Text>
              <Text variant="bodySm" color="muted" numberOfLines={1}>
                {song.artist}
              </Text>
            </View>
          </Pressable>
        ))
      )}
      {canControl ? (
        <Button label="Add songs" variant="secondary" fullWidth onPress={() => router.navigate((offline ? '/library' : '/search') as Href)} />
      ) : null}
    </Card>
  );
}

export function JamRoom({ code }: { code: string }) {
  const { isHost, offline, members, news, nudgeMs, guestsControl, leave, nudge, setGuestsControl } = useJamStore();
  const [leaving, setLeaving] = useState(false);
  const canControl = isHost || guestsControl;
  const share = () => void Share.share({ message: `Join my Witkins jam with code ${code}` });

  return (
    <>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {offline ? (
            <View style={{ flex: 1 }}>
              <Text variant="titleMd">Hotspot jam</Text>
              <Text variant="bodySm" color="muted">
                {isHost ? 'Friends join your hotspot, then tap No internet? in Jam.' : 'No internet needed. The host picks the songs.'}
              </Text>
            </View>
          ) : (
            <>
              <View>
                <Text variant="bodySm" color="muted">
                  Jam code
                </Text>
                <Text variant="displayMd" selectable style={{ letterSpacing: 5 }}>
                  {code}
                </Text>
              </View>
              <Button label="Invite" onPress={share} />
            </>
          )}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {members.map((m) => (
            <Avatar key={m.id} member={m} />
          ))}
        </View>
      </Card>

      <NowPlaying canControl={canControl} />

      {news.length > 0 ? (
        <Card title="Activity">
          {news.map((n, i) => (
            <Text key={n.id} variant="bodySm" color={i === 0 ? 'ink' : 'muted'} numberOfLines={1}>
              {n.text}
            </Text>
          ))}
        </Card>
      ) : null}

      <UpNext canControl={canControl} />

      {isHost ? (
        offline ? null : <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.base }}>
            <View style={{ flex: 1 }}>
              <Text variant="titleSm">Guests can control</Text>
              <Text variant="bodySm" color="muted">
                Off means only you play, skip and seek.
              </Text>
            </View>
            <Switch label="Guests can control" value={guestsControl} onValueChange={setGuestsControl} />
          </View>
        </Card>
      ) : (
        // The others are timed against the host.
        <Card title="Sound timing">
          <Text variant="bodySm" color="body">
            {guestsControl ? 'Hearing it later than the others? Press +.' : 'The host has the controls. Hearing it late? Press +.'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg }}>
            <IconButton label="Play later" onPress={() => nudge(-50)}>
              <Minus size={22} color={colors.ink} />
            </IconButton>
            <Text variant="titleMd" style={{ fontVariant: ['tabular-nums'], minWidth: 90, textAlign: 'center' }}>
              {nudgeMs > 0 ? '+' : ''}
              {nudgeMs} ms
            </Text>
            <IconButton label="Play earlier" onPress={() => nudge(50)}>
              <Plus size={22} color={colors.ink} />
            </IconButton>
          </View>
        </Card>
      )}

      <Button label={isHost ? 'End jam' : 'Leave jam'} variant="secondary" fullWidth onPress={() => setLeaving(true)} />

      <Dialog visible={leaving} onClose={() => setLeaving(false)} title={isHost ? 'End the jam?' : 'Leave the jam?'}>
        <Text variant="bodySm" color="body">
          {isHost ? 'It ends for everyone.' : 'Your music keeps playing on this phone.'}
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }}>
          <Button label="Cancel" variant="secondary" onPress={() => setLeaving(false)} />
          <Button
            label={isHost ? 'End jam' : 'Leave'}
            onPress={() => {
              setLeaving(false);
              leave();
            }}
          />
        </View>
      </Dialog>
    </>
  );
}
