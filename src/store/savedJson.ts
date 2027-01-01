/**
 * savedJson — where the stores that change often are saved. `persist` hands over the
 * state on every change, even of a field that is not saved. This writes only when a
 * saved field is another one, and turns it into text only when it writes.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import type { PersistStorage, StorageValue } from 'zustand/middleware';

/** Writes that are still to come. */
const waiting = new Set<() => void>();
/** Writes what is still gathering, before something else is saved that counts on it. */
export const writeAll = () => waiting.forEach((write) => write());

// Leaving the app is the last chance: it may not come back.
AppState.addEventListener('change', (state) => {
  if (state !== 'active') writeAll();
});
// A closing window.
if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('pagehide', writeAll);

/** Saved fields are replaced when they change, never altered in place. */
function same<S>(a: StorageValue<S> | null, b: StorageValue<S>) {
  if (!a || a.version !== b.version) return false;
  const before = (a.state ?? {}) as Record<string, unknown>;
  const now = b.state as Record<string, unknown>;
  const keys = Object.keys(now);
  return keys.length === Object.keys(before).length && keys.every((key) => Object.is(now[key], before[key]));
}

/** `gatherMs` is how long changes are gathered into one write; 0 writes at once. */
export function savedJson<S>(gatherMs = 0): PersistStorage<S> {
  let last: StorageValue<S> | null = null;
  let key = '';
  let writtenAt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const write = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    waiting.delete(write);
    writtenAt = Date.now();
    const value = last;
    AsyncStorage.setItem(key, JSON.stringify(value)).catch((error: unknown) => {
      console.warn(`Could not save ${key}`, error);
      // So the next change tries again.
      if (last === value) last = null;
    });
  };

  return {
    getItem: async (name) => {
      const text = await AsyncStorage.getItem(name);
      last = text ? (JSON.parse(text) as StorageValue<S>) : null;
      return last;
    },
    removeItem: (name) => {
      if (timer) clearTimeout(timer);
      timer = null;
      waiting.delete(write);
      last = null;
      return AsyncStorage.removeItem(name);
    },
    setItem: (name, value) => {
      if (!same(last, value)) {
        key = name;
        last = value;
        waiting.add(write);
      }
      if (!waiting.has(write)) return;
      // Timers can stall in the background, so an overdue write goes out now.
      const overdue = AppState.currentState !== 'active' && Date.now() - writtenAt >= gatherMs;
      if (!gatherMs || overdue) write();
      else timer ??= setTimeout(write, gatherMs);
    },
  };
}
