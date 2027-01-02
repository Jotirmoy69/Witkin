/**
 * JamRoom — the page while in a jam: who is here, what plays, and what comes next.
 * It is one list, so that the coming songs can be held and dragged, and a long queue stays quick.
 */

import { router, type Href } from 'expo-router';
import { Minus, Pause, Play, Plus, SkipBack, SkipForward, X } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppendToJamButton } from '@/components/jam/AppendToJam';
import { ReactionBar } from '@/components/jam/Reactions';
import { Artwork } from '@/components/ui/Artwork';
import { Button, IconButton } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { SongRow } from '@/components/ui/SongRow';
import { SortableList } from '@/components/ui/SortableList';
import { Squircle } from '@/components/ui/Squircle';
import { Switch } from '@/components/ui/Switch';
import { RollingText } from '@/components/ui/RollingText';
import { Text } from '@/components/ui/Text';
import { TopFade } from '@/components/ui/TopFade';
import { colors, rounded, shadows, sizes, spacing } from '@/design/tokens';
import { useDesktopLayout, useResponsive } from '@/hooks/useResponsive';
import { useStatusBarRoom } from '@/hooks/useStatusBarRoom';
import { haptics } from '@/lib/haptics';
import { useJamStore, type JamMember } from '@/store/jamStore';
import { usePlayerStore } from '@/store/playerStore';
import { toast } from '@/store/toastStore';
import type { Song } from '@/types';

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
          <RollingText variant="bodySm" color="muted">
            {clock(position)}
          </RollingText>
          <RollingText variant="bodySm" color="muted">
            {clock(duration)}
          </RollingText>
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

export function JamRoom({ code, title }: { code: string; title: React.ReactNode }) {
  const { isHost, offline, members, news, more, nudgeMs, guestsControl, leave, nudge, setGuestsControl, mayClear } = useJamStore();
  const queue = usePlayerStore((s) => s.queue);
  const index = usePlayerStore((s) => s.currentIndex);
  const { moveUpcoming, removeFromQueue, playQueue, clearUpcoming } = usePlayerStore.getState();
  const top = useStatusBarRoom() + spacing.sm;
  const { bottom } = useSafeAreaInsets();
  const { isWide } = useResponsive();
  const roomy = useDesktopLayout();
  const [leaving, setLeaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const canControl = isHost || guestsControl;
  const share = () => void Share.share({ message: `Join my Witkins jam with code ${code}` });

  const coming = queue.slice(index + 1);
  const waiting = coming.length + (isHost ? 0 : more);
  const play = (song: Song) => {
    if (!canControl) return toast.info('The host has the controls.');
    playQueue(queue, queue.findIndex((s) => s.id === song.id));
  };

  const header = (
    <View style={{ paddingHorizontal: spacing.base }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg }}>
        {title}
        {/* Up here, as the songs below can be many. */}
        <Button label={isHost ? 'End jam' : 'Leave'} variant="outline" onPress={() => setLeaving(true)} style={{ marginLeft: 'auto', alignSelf: 'center' }} />
      </View>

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

      <View style={{ gap: spacing.sm, marginTop: spacing.xs, marginBottom: spacing.md }}>
        <Text variant="titleMd" accessibilityRole="header">
          {waiting ? `Up next (${waiting})` : 'Up next'}
        </Text>
        <Text variant="bodySm" color="muted">
          {!waiting ? 'Nothing queued.' : canControl ? 'Hold a song, then drag it to change the order for everyone.' : 'The host chooses the order.'}
        </Text>
        {canControl ? (
          <>
            <AppendToJamButton />
            <Button label="Add songs" variant="secondary" fullWidth onPress={() => router.navigate((offline ? '/library' : '/search') as Href)} />
          </>
        ) : null}
        {/* Guests see it too, and are told that it is the host's. */}
        {waiting ? <Button label="Clear Queue" variant="outline" fullWidth onPress={() => mayClear() && setClearing(true)} /> : null}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View style={{ flex: 1, width: '100%', maxWidth: isWide ? sizes.webMaxContent : undefined, alignSelf: 'center' }}>
        <SortableList
          songs={coming}
          fixed={!canControl}
          paddingTop={top}
          paddingBottom={(roomy ? spacing.xl : isWide ? 96 : 150) + (isWide ? 0 : bottom)}
          header={header}
          onMove={(song, to) => moveUpcoming(song.id, to)}
          renderSong={(song, place) => (
            <SongRow
              song={song}
              context={queue}
              onPress={() => play(song)}
              onNudge={canControl ? (by) => moveUpcoming(song.id, place + by) : undefined}
              trailing={
                canControl ? (
                  <IconButton label="Remove from the jam" size={28} onPress={() => removeFromQueue(song.id)}>
                    <X size={18} color={colors.muted} />
                  </IconButton>
                ) : null
              }
            />
          )}
          footer={
            !isHost && more > 0 ? (
              <Text variant="bodySm" color="muted" style={{ textAlign: 'center', padding: spacing.base }}>
                {more === 1 ? 'And 1 more song after these.' : `And ${more} more songs after these.`}
              </Text>
            ) : null
          }
        />
      </View>
      <TopFade />

      <Dialog visible={clearing} onClose={() => setClearing(false)} title="Clear the queue?">
        <Text variant="bodySm" color="body">
          Every coming song goes, for everyone. The current one plays on.
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }}>
          <Button label="Cancel" variant="secondary" onPress={() => setClearing(false)} />
          <Button
            label="Clear"
            onPress={() => {
              setClearing(false);
              clearUpcoming();
            }}
          />
        </View>
      </Dialog>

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
    </View>
  );
}
