/**
 * busyStore - things the listener is waiting on, for the Dynamic Island. One only
 * shows once it has lasted long enough to be noticed, so quick work stays quiet.
 */

import { useEffect } from 'react';
import { create } from 'zustand';

const SHOW_AFTER_MS = 1200;

export interface BusyTask {
  key: string;
  /** A word or a count: it has the right end of the island. */
  label: string;
  /** From 0 to 1, or null when there is no telling how long is left. */
  progress: number | null;
  visible: boolean;
}

export const useBusyStore = create<{ tasks: BusyTask[] }>(() => ({ tasks: [] }));

const timers = new Map<string, ReturnType<typeof setTimeout>>();
const change = (key: string, patch: Partial<BusyTask>) =>
  useBusyStore.setState((s) => ({ tasks: s.tasks.map((t) => (t.key === key ? { ...t, ...patch } : t)) }));

export const busy = {
  /** Starts a wait, or updates the words and progress of one already going. */
  set(key: string, label: string, progress: number | null = null) {
    if (useBusyStore.getState().tasks.some((t) => t.key === key)) return change(key, { label, progress });
    useBusyStore.setState((s) => ({ tasks: [...s.tasks, { key, label, progress, visible: false }] }));
    timers.set(key, setTimeout(() => change(key, { visible: true }), SHOW_AFTER_MS));
  },
  done(key: string) {
    clearTimeout(timers.get(key));
    timers.delete(key);
    useBusyStore.setState((s) => ({ tasks: s.tasks.filter((t) => t.key !== key) }));
  },
};

/** Keeps the island told about a wait a screen already knows of; null means there is none. */
export function useBusy(key: string, label: string | null, progress: number | null = null) {
  useEffect(() => {
    if (label === null) busy.done(key);
    else busy.set(key, label, progress);
  }, [key, label, progress]);
  useEffect(() => () => busy.done(key), [key]);
}
