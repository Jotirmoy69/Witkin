/** Keys for the whole window. Search has its own, Ctrl+K, in the top bar. */

import { useEffect } from 'react';

import { setFullScreen } from '@/desktop/fullScreen';
import { pointer } from '@/desktop/shell';
import { nudgeVolume, toggleMute } from '@/desktop/volume';
import { usePlayerStore } from '@/store/playerStore';
import { useShellStore } from '@/store/shellStore';

/** Somewhere the key already means something. */
const busy = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'BUTTON', 'A'].includes(target.tagName));
/** A menu or dialog closes itself with Escape. */
const covered = () => document.querySelector('[aria-modal="true"]') !== null;

function act(event: KeyboardEvent): boolean {
  const player = usePlayerStore.getState();
  if (event.ctrlKey) {
    if (event.key === 'ArrowRight') player.next();
    else if (event.key === 'ArrowLeft') player.previous();
    else if (event.key === 'ArrowUp') nudgeVolume(10);
    else if (event.key === 'ArrowDown') nudgeVolume(-10);
    else return false;
    return true;
  }
  if (event.altKey || event.shiftKey) return false;
  if (event.key === 'Escape' && useShellStore.getState().bigLyrics) {
    setFullScreen(false);
    useShellStore.setState({ bigLyrics: false });
    return true;
  }
  if (event.key === ' ') player.togglePlay();
  else if (event.key === 'm') toggleMute();
  else return false;
  return true;
}

export function useShortcuts() {
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (!event.defaultPrevented && !event.repeat && (event.key === 'Escape' ? !covered() : !busy(event.target)) && act(event)) event.preventDefault();
    };
    const point = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    };
    window.addEventListener('keydown', press);
    window.addEventListener('pointerdown', point, true);
    return () => {
      window.removeEventListener('keydown', press);
      window.removeEventListener('pointerdown', point, true);
    };
  }, []);
}
