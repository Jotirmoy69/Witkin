/**
 * QueueSheet — the queue modal. Two tabs: "Up Next" (now playing + upcoming,
 * with remove) and "Recently played". Save / Restore / Clear queue actions.
 */

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { ChevronDown, X } from 'lucide-react-native';

import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { usePlayerStore } from '@/store/playerStore';
import type { Song } from '@/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Tab = 'queue' | 'recent';

type Row = { key: string; heading: string } | { key: string; song: Song; from: 'current' | 'queue' | 'autoplay' };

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

  const rows: Row[] = [];
  if (current) rows.push({ key: 'now', heading: 'Now playing' }, { key: 'current', song: current, from: 'current' });
  rows.push({ key: 'up', heading: `Up next (${upNext.length})` });
  upNext.forEach((song) => rows.push({ key: `q-${song.id}`, song, from: 'queue' }));
  if (autoplayQueue.length > 0) {
    rows.push({ key: 'auto', heading: `Autoplay (${autoplayQueue.length})` });
    autoplayQueue.forEach((song) => rows.push({ key: `a-${song.id}`, song, from: 'autoplay' }));
  }

  const renderRow = ({ item }: { item: Row }) => {
    if ('heading' in item) {
      return (
        <Text variant="captionUpper" color="muted" style={{ paddingHorizontal: spacing.base + spacing.sm, paddingTop: spacing.base, paddingBottom: spacing.xs }}>
          {item.heading}
        </Text>
      );
    }
    const { song, from } = item;
    return (
      <SongRow
        song={song}
        context={from === 'autoplay' ? autoplayQueue : queue}
        trailing={
          from === 'current' ? undefined : (
            <IconButton
              label={from === 'queue' ? 'Remove from queue' : 'Remove from autoplay'}
              size={28}
              onPress={() => (from === 'queue' ? removeFromQueue : removeFromAutoplayQueue)(song.id)}>
              <X size={18} color={colors.muted} />
            </IconButton>
          )
        }
      />
    );
  };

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
          <Animated.FlatList
            itemLayoutAnimation={LinearTransition.springify().dampingRatio(1).duration(350)}
            data={rows}
            keyExtractor={(row) => row.key}
            renderItem={renderRow}
            contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
            ListFooterComponent={
              <View style={{ flexDirection: 'row', gap: spacing.sm, padding: spacing.base }}>
                <Button label="Save" variant="secondary" onPress={saveQueueSnapshot} />
                <Button label="Restore" variant="secondary" onPress={restoreQueueSnapshot} disabled={savedQueue.length === 0} />
                <Button label="Clear" variant="outline" onPress={clearQueue} />
              </View>
            }
          />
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
