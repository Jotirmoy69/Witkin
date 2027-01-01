/** Loads a page from the network, remembering it so going back costs nothing (even offline). */

import { startTransition, useCallback, useEffect, useState } from 'react';

import { SourceError } from '@/sources/types';

const CACHE_LIMIT = 40;
const cache = new Map<string, unknown>();

function describe(error: unknown): string {
  // A SourceError is an answer from the server; anything else is the connection.
  return error instanceof SourceError ? error.message : 'Check your internet connection and try again.';
}

/** Nothing is asked for until `enabled`. */
export function useBrowse<T>(key: string, load: (signal: AbortSignal) => Promise<T>, enabled = true) {
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key });
  const [attempt, setAttempt] = useState(0);
  const cached = cache.get(key) as T | undefined;

  useEffect(() => {
    if (!enabled || cache.has(key)) return;
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return;
        cache.set(key, data);
        if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
        // Drawing a page is a lot at once; this lets touches and scrolling in between.
        startTransition(() => setState({ key, data }));
      },
      (error) => {
        if (!controller.signal.aborted) setState({ key, error: describe(error) });
      },
    );
    return () => controller.abort();
    // `load` is remade on every render; `key` says when the page really changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt, enabled]);

  const retry = useCallback(() => {
    setState({ key });
    setAttempt((n) => n + 1);
  }, [key]);

  const current = state.key === key ? state : undefined;
  return { data: cached ?? current?.data, error: cached ? undefined : current?.error, retry };
}
