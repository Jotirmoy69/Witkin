/** Keys for the whole window. Search has its own, Ctrl+K, in the top bar. */

import { useEffect } from 'react';

import { setFullScreen } from '@/desktop/fullScreen';
import { pointer } from '@/desktop/shell';
import { nudgeVolume, toggleMute } from '@/desktop/volume';
import { usePlayerStore } from '@/store/playerStore';
import { useShellStore } from '@/store/shellStore';

/** Somewhere the key already means something: any key where text is typed, Space on a button. */
const busy = ({ target, key }: KeyboardEvent) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', ...(key === ' ' ? ['BUTTON', 'A'] : [])].includes(target.tagName));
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
      if (!event.defaultPrevented && !event.repeat && (event.key === 'Escape' ? !covered() : !busy(event)) && act(event)) event.preventDefault();
    };
    const point = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    };
    // A menu opened with the keyboard grows out of its button, not from the last click.
    const keyed = (event: KeyboardEvent) => {
      const on = document.activeElement;
      if ((event.key !== 'Enter' && event.key !== ' ') || !on || on === document.body) return;
      const box = on.getBoundingClientRect();
      pointer.x = box.left + box.width / 2;
      pointer.y = box.top + box.height / 2;
    };
    window.addEventListener('keydown', keyed, true);
    window.addEventListener('keydown', press);
    // A clicked button keeps the keyboard, so Space would press it again instead of pausing.
    const clicked = (event: MouseEvent) => {
      const on = document.activeElement;
      if (event.detail > 0 && on instanceof HTMLElement && ['BUTTON', 'A'].includes(on.tagName)) on.blur();
    };
    window.addEventListener('pointerdown', point, true);
    window.addEventListener('click', clicked, true);
    return () => {
      window.removeEventListener('keydown', keyed, true);
      window.removeEventListener('keydown', press);
      window.removeEventListener('pointerdown', point, true);
      window.removeEventListener('click', clicked, true);
    };
  }, []);
}
