/**
 * useYouTubeSearch — explicit-submit, cancellable music search with full request
 * lifecycle state (idle / loading / success / empty / error).
 *
 * - Only searches when the user submits the query.
 * - Aborts the in-flight request when the query changes (no race conditions).
 * - Surfaces a typed error kind so the UI can show the right empty state.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { searchVideos } from '@/api/youtube';

import { isDesktop } from '@/desktop/bridge';
import type { ApiErrorKind, Song } from '@/types';

import { useBusy } from '@/store/busyStore';

export type SearchStatus = 'idle' | 'loading' | 'success' | 'empty' | 'error';

export interface UseYouTubeSearchResult {
  query: string;
  submittedQuery: string;
  setQuery: (value: string) => void;
  /** Fill in the box and search for it at once. */
  search: (text: string) => void;
  submitSearch: () => void;
  status: SearchStatus;
  results: Song[];
  errorKind: ApiErrorKind | null;
  errorMessage: string | null;
}

/** `quiet` when the wait is shown in place, as under the top bar's search box, so the island need not say it. */
export function useYouTubeSearch(quiet = isDesktop): UseYouTubeSearchResult {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<SearchStatus>('idle');
  const [results, setResults] = useState<Song[]>([]);
  const [errorKind, setErrorKind] = useState<ApiErrorKind | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [submittedQuery, setSubmittedQuery] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const trimmed = submittedQuery.trim();

    // Cancel any prior request.
    abortRef.current?.abort();

    const controller = new AbortController();
    abortRef.current = controller;
    let active = true;

    // All state transitions happen inside this async routine (never
    // synchronously in the effect body) so we don't trigger cascading renders.
    const run = async (): Promise<void> => {
      if (trimmed.length === 0) {
        setStatus('idle');
        setResults([]);
        setErrorKind(null);
        setErrorMessage(null);
        return;
      }

      setStatus('loading');
      setErrorKind(null);
      setErrorMessage(null);

      try {
        const songs = await searchVideos(trimmed, controller.signal);
        if (!active) return;
        setResults(songs);
        setStatus(songs.length === 0 ? 'empty' : 'success');
      } catch (err: unknown) {
        if (!active) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setErrorKind('network');
        setErrorMessage('Search failed. Check your connection and try again.');
        setResults([]);
        setStatus('error');
      }
    };

    void run();

    return () => {
      active = false;
      controller.abort();
    };
  }, [submittedQuery]);

  useBusy('search', status === 'loading' && !quiet ? 'Searching' : null);

  const search = useCallback((text: string) => {
    setQuery(text);
    setSubmittedQuery(text.trim());
  }, []);

  return { query, submittedQuery, setQuery, search, submitSearch: () => setSubmittedQuery(query.trim()), status, results, errorKind, errorMessage };
}
