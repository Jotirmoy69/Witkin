/** The volume of whichever device plays; mute, and back to where it was. */

import { useDevicesStore } from '@/store/devicesStore';
import { useOutputStore } from '@/store/outputStore';
import { usePlayerStore } from '@/store/playerStore';
import { useShellStore } from '@/store/shellStore';

export function useVolume() {
  const own = usePlayerStore((s) => s.volume);
  const other = useOutputStore((s) => (s.elsewhere ? s.volume : null));
  return other ?? own;
}

const current = () => {
  const { elsewhere, volume } = useOutputStore.getState();
  return elsewhere ? volume : usePlayerStore.getState().volume;
};

export const changeVolume = (volume: number) => useDevicesStore.getState().setVolume(volume);

export function toggleMute() {
  const volume = current();
  if (volume > 0) {
    useShellStore.setState({ loud: volume });
    changeVolume(0);
  } else changeVolume(useShellStore.getState().loud || 100);
}

export const nudgeVolume = (by: number) => changeVolume(current() + by);
