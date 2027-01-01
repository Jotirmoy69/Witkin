/** The frame of an artist or album page: back button, loading and error states. */

import { TopFade } from '@/components/ui/TopFade';
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton, SkeletonRow } from '@/components/ui/Skeleton';
import { colors, spacing } from '@/design/tokens';
import { useBusy } from '@/store/busyStore';

export interface BrowsePageProps {
  error?: string;
  onRetry: () => void;
  /** Leave out while loading. */
  children?: React.ReactNode;
  /** Shape of the header placeholder. */
  round?: boolean;
}

export function BrowsePage({ error, onRetry, children, round }: BrowsePageProps) {
  const insets = useSafeAreaInsets();
  const size = round ? 128 : 200;
  useBusy('browse', !children && !error ? 'Loading' : null);

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={{ paddingTop: insets.top + spacing.sm, paddingBottom: 160 }}>
        <View style={{ paddingHorizontal: spacing.base }}>
          <IconButton label="Back" onPress={() => router.back()} style={{ marginLeft: -8 }}>
            <ChevronLeft size={26} color={colors.ink} />
          </IconButton>
        </View>

        {children ??
          (error ? (
            <EmptyState title="Could not load this page" message={error} actionLabel="Try again" onAction={onRetry} />
          ) : (
            <View accessibilityLabel="Loading">
              <View style={{ alignItems: 'center', gap: spacing.sm, marginVertical: spacing.base }}>
                <Skeleton width={size} height={size} radius={round ? size / 2 : size * 0.26} />
                <Skeleton width={180} height={26} />
                <Skeleton width={110} height={14} />
              </View>
              {[0, 1, 2, 3, 4].map((i) => (
                <SkeletonRow key={i} />
              ))}
            </View>
          ))}
      </ScrollView>
      <TopFade />
    </>
  );
}
