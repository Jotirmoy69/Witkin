/**
 * QueueSheet — the queue modal. Two tabs: "Up Next" (now playing + upcoming,
 * held and dragged into another order, with remove) and "Recently played". Save / Restore / Clear queue actions.
 */

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ChevronDown, X } from 'lucide-react-native';

import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScrollFade } from '@/components/ui/ScrollFade';
import { SongRow } from '@/components/ui/SongRow';
import { SortableList } from '@/components/ui/SortableList';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { useJamStore } from '@/store/jamStore';
import { usePlayerStore } from '@/store/playerStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Tab = 'queue' | 'recent';

export function QueueSheet() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('queue');

  const queue = usePlayerStore((s) => s.queue);
  const autoplayQueue = usePlayerStore((s) => s.autoplayQueue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const recentlyPlayed = usePlayerStore((s) => s.recentlyPlayed);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const removeFromAutoplayQueue = usePlayerStore((s) => s.removeFromAutoplayQueue);
  const moveUpcoming = usePlayerStore((s) => s.moveUpcoming);
  const clearQueue = () => {
    const jam = useJamStore.getState();
    if (!jam.mayClear()) return;
    // In a jam the song goes on for everyone.
    if (jam.code) usePlayerStore.getState().clearUpcoming();
    else usePlayerStore.getState().clearQueue();
  };
  const saveQueueSnapshot = usePlayerStore((s) => s.saveQueueSnapshot);
  const restoreQueueSnapshot = usePlayerStore((s) => s.restoreQueueSnapshot);
  const savedQueue = usePlayerStore((s) => s.savedQueue);

  const current = currentIndex >= 0 ? queue[currentIndex] : null;
  const upNext = currentIndex >= 0 ? queue.slice(currentIndex + 1) : queue;
  // One list, so a song can be dragged from the one into the other.
  const coming = [...upNext, ...autoplayQueue.filter((song) => !upNext.some((s) => s.id === song.id))];

  const heading = (text: string) => (
    <Text variant="captionUpper" color="muted" style={{ paddingHorizontal: spacing.base + spacing.sm, paddingTop: spacing.base, paddingBottom: spacing.xs }}>
      {text}
    </Text>
  );
  const removeButton = (label: string, onPress: () => void) => (
    <IconButton label={label} size={28} onPress={onPress}>
      <X size={18} color={colors.muted} />
    </IconButton>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas, paddingTop: insets.top + spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.base }}>
        <IconButton label="Close" onPress={() => router.back()}>
          <ChevronDown size={26} color={colors.ink} />
        </IconButton>
        <Text variant="captionUpper" color="body">
          Queue
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={{ paddingHorizontal: spacing.base, paddingVertical: spacing.sm }}>
        <SegmentedControl
          options={[{ id: 'queue', label: 'Up Next' }, { id: 'recent', label: 'Recently played' }]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'queue' ? (
        queue.length === 0 ? (
          <EmptyState title="The queue is empty" message="Play a song or start a radio to fill it up." actionLabel="Browse" onAction={() => router.navigate('/')} />
        ) : (
          <SortableList
            songs={coming}
            fade={colors.canvas}
            paddingBottom={insets.bottom + 120}
            onMove={(song, to) => moveUpcoming(song.id, to, true)}
            header={
              <>
                {current ? heading('Now playing') : null}
                {current ? <SongRow song={current} context={queue} /> : null}
                {heading(`Up next (${coming.length})`)}
              </>
            }
            renderSong={(song, index) => (
              <SongRow
                song={song}
                context={index < upNext.length ? queue : autoplayQueue}
                onNudge={(by) => moveUpcoming(song.id, index + by, true)}
                trailing={
                  upNext.some((s) => s.id === song.id)
                    ? removeButton('Remove from queue', () => removeFromQueue(song.id))
                    : removeButton('Remove from autoplay', () => removeFromAutoplayQueue(song.id))
                }
              />
            )}
            footer={
              <>
                {autoplayQueue.length > 0 ? (
                  <Text variant="caption" color="muted" style={{ textAlign: 'center', paddingTop: spacing.sm }}>
                    {autoplayQueue.length === 1 ? 'The last one was' : `The last ${autoplayQueue.length} were`} picked by Autoplay.
                  </Text>
                ) : null}
                <View style={{ flexDirection: 'row', gap: spacing.sm, padding: spacing.base }}>
                  <Button label="Save" variant="secondary" onPress={saveQueueSnapshot} />
                  <Button label="Restore" variant="secondary" onPress={restoreQueueSnapshot} disabled={savedQueue.length === 0} />
                  <Button label="Clear" variant="outline" onPress={clearQueue} />
                </View>
              </>
            }
          />
        )
      ) : recentlyPlayed.length === 0 ? (
        <EmptyState title="No history yet" message="Songs you play will show up here." />
      ) : (
        <ScrollFade color={colors.canvas}>
          {(fade) => (
            <ScrollView {...fade} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
              {recentlyPlayed.map((song) => (
                <SongRow key={song.id} song={song} context={recentlyPlayed} />
              ))}
            </ScrollView>
          )}
        </ScrollFade>
      )}
    </View>
  );
}

export default QueueSheet;
