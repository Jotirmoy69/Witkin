/**
 * Shelf — a titled horizontal scroll row of cards ("Listen Now", "Made For
 * You", "Recently Played"). The workhorse of the Home screen.
 */

import { Children, isValidElement } from 'react';
import { FlatList, useWindowDimensions, View } from 'react-native';

import { SectionHeader } from '@/components/ui/SectionHeader';
import { spacing } from '@/design/tokens';

export interface ShelfProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Width of every card, if they are all the same; saves measuring them. */
  itemWidth?: number;
  /** Repeated along the shelf while there are no cards yet, so they arrive without moving the page. */
  placeholder?: React.ReactNode;
  children?: React.ReactNode;
}

const GAP = spacing.base;
// Not `gap` on the row: the list puts a spacer where cards are left out, which would get one too.
const Gap = () => <View style={{ width: GAP }} />;

export function Shelf({ title, subtitle, actionLabel, onAction, itemWidth, placeholder, children }: ShelfProps) {
  const { width } = useWindowDimensions();
  const cards = Children.toArray(children);
  const fitting = Math.ceil(width / ((itemWidth ?? 128) + GAP));

  return (
    <View style={{ marginBottom: spacing.xl }}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <SectionHeader title={title} subtitle={subtitle} actionLabel={actionLabel} onAction={onAction} />
      </View>
      {cards.length === 0 && placeholder ? (
        <View style={{ flexDirection: 'row', gap: GAP, paddingHorizontal: spacing.base, overflow: 'hidden' }}>
          {Array.from({ length: fitting }, (_, i) => (
            <View key={i} style={{ flexShrink: 0 }}>
              {placeholder}
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          horizontal
          data={cards}
          keyExtractor={(card, i) => (isValidElement(card) && card.key) || String(i)}
          renderItem={({ item }) => <>{item}</>}
          ItemSeparatorComponent={Gap}
          getItemLayout={
            itemWidth
              ? (_, index) => ({
                  index,
                  offset: spacing.base + index * (itemWidth + GAP),
                  length: itemWidth + (index < cards.length - 1 ? GAP : 0),
                })
              : undefined
          }
          initialNumToRender={fitting}
          maxToRenderPerBatch={2}
          windowSize={3}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.base }}
        />
      )}
    </View>
  );
}

export default Shelf;
