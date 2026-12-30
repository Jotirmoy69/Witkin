/**
 * EmptyState — icon + copy + optional CTA for empty lists and error states.
 */

import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, title, message, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 56, paddingHorizontal: 24, gap: 12 }}>
      {icon}
      <Text variant="titleMd" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      {message ? (
        <Text variant="bodySm" color="body" style={{ textAlign: 'center', maxWidth: 320 }}>
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} variant="secondary" onPress={onAction} style={{ marginTop: 8, alignSelf: 'center' }} />
      ) : null}
    </View>
  );
}

export default EmptyState;
