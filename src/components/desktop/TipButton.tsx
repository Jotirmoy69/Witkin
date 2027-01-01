/** Tells a tip in the island when asked; pressed again, the next one. */

import { Lightbulb } from 'lucide-react-native';

import { BarButton } from '@/components/desktop/BarButton';
import { colors } from '@/design/tokens';
import { useTipStore } from '@/store/tipStore';

export function TipButton({ size }: { size?: number }) {
  const showing = useTipStore((s) => s.tip !== null);
  return (
    <BarButton label="Show a tip" tip="below" size={size} onPress={() => useTipStore.getState().tell(true)}>
      <Lightbulb size={19} color={showing ? colors.ink : colors.body} />
    </BarButton>
  );
}
