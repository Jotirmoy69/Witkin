/**
 * Shelf — a titled horizontal scroll row of cards ("Listen Now", "Made For
 * You", "Recently Played"). The workhorse of the Home screen.
 */

import { ScrollView, View } from 'react-native';

import { SectionHeader } from '@/components/ui/SectionHeader';
import { spacing } from '@/design/tokens';

export interface ShelfProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  children: React.ReactNode;
}

export function Shelf({ title, subtitle, actionLabel, onAction, children }: ShelfProps) {
  return (
    <View style={{ marginBottom: spacing.xl }}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <SectionHeader title={title} subtitle={subtitle} actionLabel={actionLabel} onAction={onAction} />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.base, gap: spacing.base }}>
        {children}
      </ScrollView>
    </View>
  );
}

export default Shelf;
