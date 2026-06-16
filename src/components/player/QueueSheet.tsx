/**
 * QueueSheet — the queue modal. Two tabs: "Up Next" (now playing + upcoming,
 * with remove) and "Recently played". Save / Restore / Clear queue actions.
 */

import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ChevronDown, X } from 'lucide-react-native';

import { Button, IconButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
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
  const clearQueue = usePlayerStore((s) => s.clearQueue);
  const saveQueueSnapshot = usePlayerStore((s) => s.saveQueueSnapshot);
  const restoreQueueSnapshot = usePlayerStore((s) => s.restoreQueueSnapshot);
  const savedQueue = usePlayerStore((s) => s.savedQueue);

  const current = currentIndex >= 0 ? queue[currentIndex] : null;
  const upNext = currentIndex >= 0 ? queue.slice(currentIndex + 1) : queue;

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

      <View style={{ flexDirection: 'row', gap: spacing.xs, paddingHorizontal: spacing.base, paddingVertical: spacing.sm }}>
        <Chip label="Up Next" active={tab === 'queue'} onPress={() => setTab('queue')} />
        <Chip label="Recently played" active={tab === 'recent'} onPress={() => setTab('recent')} />
      </View>

      {tab === 'queue' ? (
        queue.length === 0 ? (
          <EmptyState title="The queue is empty" message="Play a song or start a radio to fill it up." actionLabel="Browse" onAction={() => router.navigate('/')} />
        ) : (
          <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
            {current ? (
              <>
                <Text variant="captionUpper" color="muted" style={{ paddingHorizontal: spacing.base, paddingTop: spacing.xs }}>
                  Now playing
                </Text>
                <SongRow song={current} context={queue} />
              </>
            ) : null}

            <Text variant="captionUpper" color="muted" style={{ paddingHorizontal: spacing.base, paddingTop: spacing.base }}>
              Up next ({upNext.length})
            </Text>
            {upNext.map((song) => (
              <SongRow
                key={song.id}
                song={song}
                context={queue}
                trailing={
                  <IconButton label="Remove from queue" size={28} onPress={() => removeFromQueue(song.id)}>
                    <X size={18} color={colors.muted} />
                  </IconButton>
                }
              />
            ))}

            {autoplayQueue.length > 0 ? (
              <>
                <Text variant="captionUpper" color="muted" style={{ paddingHorizontal: spacing.base, paddingTop: spacing.base }}>
                  Autoplay ({autoplayQueue.length})
                </Text>
                {autoplayQueue.map((song) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    context={autoplayQueue}
                    trailing={
                      <IconButton label="Remove from autoplay" size={28} onPress={() => removeFromAutoplayQueue(song.id)}>
                        <X size={18} color={colors.muted} />
                      </IconButton>
                    }
                  />
                ))}
              </>
            ) : null}

            <View style={{ flexDirection: 'row', gap: spacing.sm, padding: spacing.base }}>
              <Button label="Save" variant="secondary" onPress={saveQueueSnapshot} />
              <Button label="Restore" variant="secondary" onPress={restoreQueueSnapshot} disabled={savedQueue.length === 0} />
              <Button label="Clear" variant="outline" onPress={clearQueue} />
            </View>
          </ScrollView>
        )
      ) : recentlyPlayed.length === 0 ? (
        <EmptyState title="No history yet" message="Songs you play will show up here." />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
          {recentlyPlayed.map((song) => (
            <SongRow key={song.id} song={song} context={recentlyPlayed} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

export default QueueSheet;
