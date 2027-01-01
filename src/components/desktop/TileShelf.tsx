/** TileShelf — a titled row that slides sideways by a page, with arrows while it is pointed at. */

import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { BarButton } from '@/components/desktop/BarButton';
import { TextLink } from '@/components/desktop/TextLink';
import { touch, useHover } from '@/components/desktop/useHover';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';

const FADE = 48;

export function TileShelf({ title, onSeeAll, children }: { title: string; onSeeAll?: () => void; children: React.ReactNode }) {
  const scroll = useRef<ScrollView>(null);
  const { over, handlers } = useHover();
  const [x, setX] = useState(0);
  const [view, setView] = useState(0);
  const [content, setContent] = useState(0);
  const before = x > 4;
  const after = x + view < content - 4;
  // Almost a page, so the last tile seen is still there to go by.
  const slide = (by: 1 | -1) => scroll.current?.scrollTo({ x: Math.max(0, x + by * view * 0.85), animated: true });

  return (
    <View {...handlers} style={{ gap: spacing.xxs, marginBottom: spacing.lg }}>
      <View style={{ height: 36, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.lg }}>
        <Text variant="displaySm" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </Text>
        {!touch && (before || after) ? (
          <View style={{ flexDirection: 'row', opacity: over ? 1 : 0, borderRadius: rounded.pill }}>
            <BarButton label={`Earlier in ${title}`} size={32} disabled={!before} onPress={() => slide(-1)}>
              <ChevronLeft size={20} color={colors.ink} />
            </BarButton>
            <BarButton label={`More of ${title}`} size={32} disabled={!after} onPress={() => slide(1)}>
              <ChevronRight size={20} color={colors.ink} />
            </BarButton>
          </View>
        ) : null}
        {onSeeAll ? (
          <View>
            <TextLink label={`Show all of ${title}`} variant="navLink" onPress={onSeeAll}>
              Show all
            </TextLink>
          </View>
        ) : null}
      </View>
      <View>
        <ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={50}
          onScroll={(e) => setX(e.nativeEvent.contentOffset.x)}
          onLayout={(e) => setView(e.nativeEvent.layout.width)}
          onContentSizeChange={setContent}
          contentContainerStyle={{ paddingHorizontal: spacing.sm }}>
          {children}
        </ScrollView>
        {before ? <Edge side="left" /> : null}
        {after ? <Edge side="right" /> : null}
      </View>
    </View>
  );
}

/** Tiles dissolve at the edge they continue past. */
function Edge({ side }: { side: 'left' | 'right' }) {
  const clear = `${colors.canvas}00`;
  return (
    <LinearGradient
      pointerEvents="none"
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      colors={side === 'left' ? [colors.canvas, clear] : [clear, colors.canvas]}
      style={{ position: 'absolute', top: 0, bottom: 0, [side]: 0, width: FADE }}
    />
  );
}
