/**
 * `useBrowse` for a long page of sections. Loading and drawing them all at once is more
 * than a cheap phone can do without stuttering, so each waits for its turn: what is near
 * the screen first, then the rest one by one while the phone has nothing else to do.
 */

import { createContext, startTransition, useContext, useEffect, useState } from 'react';
import { Dimensions, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { useBrowse } from '@/hooks/useBrowse';

interface Section {
  top: number;
  start: () => void;
}

/** Below everything, until the layout says where a section really is. */
const UNPLACED = 1e9;
const STILL_MS = 200;
/** A slow answer does not hold up the sections behind it for longer than this. */
const PATIENCE_MS = 4000;

const whenIdle = (run: () => void) => {
  // Safari has no idle callbacks.
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 500 });
  else setTimeout(run, 50);
};

/** Decides which section of a scrolling page loads next. */
export class PageLoader {
  private waiting = new Set<Section>();
  private loading = new Set<Section>();
  private pageTop = 0;
  private offset = 0;
  private height = Dimensions.get('window').height;
  private moving = false;
  private stillTimer?: ReturnType<typeof setTimeout>;
  private planned = false;

  private onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    this.offset = nativeEvent.contentOffset.y;
    this.height = nativeEvent.layoutMeasurement.height;
    if (this.waiting.size === 0) return;
    this.moving = true;
    clearTimeout(this.stillTimer);
    this.stillTimer = setTimeout(() => {
      this.moving = false;
      this.plan();
    }, STILL_MS);
    this.plan();
  };

  /** For the page's ScrollView. */
  readonly scrollProps = {
    onScroll: this.onScroll,
    onMomentumScrollEnd: this.onScroll,
    scrollEventThrottle: 50,
  };

  /** Where the view that holds the sections starts on the page. */
  placePage = (event: LayoutChangeEvent) => {
    this.pageTop = event.nativeEvent.layout.y;
  };

  place(section: Section, top: number) {
    section.top = top;
    this.plan();
  }

  add(section: Section) {
    this.waiting.add(section);
    this.plan();
    return () => this.done(section);
  }

  done(section: Section) {
    this.waiting.delete(section);
    this.loading.delete(section);
    this.plan();
  }

  private isNear(section: Section) {
    const y = this.pageTop + section.top - this.offset;
    return y > -this.height / 2 && y < this.height * 1.5;
  }

  private plan() {
    if (this.planned || this.waiting.size === 0) return;
    this.planned = true;
    whenIdle(() => {
      this.planned = false;
      this.next();
    });
  }

  private next() {
    const queue = [...this.waiting].sort((a, b) => a.top - b.top);
    // While the page moves, only what is coming into view is worth the work.
    const section = queue.find((s) => this.isNear(s)) ?? (this.moving ? undefined : queue[0]);
    if (!section || this.loading.size >= (this.moving ? 2 : 1)) return;

    this.waiting.delete(section);
    this.loading.add(section);
    setTimeout(() => {
      if (this.loading.has(section)) this.done(section);
    }, PATIENCE_MS);
    section.start();
    this.plan();
  }
}

export const PageLoaderContext = createContext(new PageLoader());

/**
 * Like `useBrowse`, but `data` only comes once it is this section's turn; until then, or
 * until it fails, `waiting` is true. `onLayout` goes on a direct child of the view that
 * has `placePage`.
 */
export function useLazyBrowse<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const loader = useContext(PageLoaderContext);
  const [turn, setTurn] = useState(false);
  const [section] = useState<Section>(() => ({ top: UNPLACED, start: () => startTransition(() => setTurn(true)) }));
  const page = useBrowse(key, load, turn);

  // A page still in memory waits too: drawing is the other half of the work.
  const data = turn ? page.data : undefined;
  const waiting = !data && !page.error;

  useEffect(() => loader.add(section), [loader, section]);
  useEffect(() => {
    if (!waiting) loader.done(section);
  }, [loader, section, waiting]);

  return {
    data,
    error: page.error,
    waiting,
    retry: page.retry,
    onLayout: (event: LayoutChangeEvent) => loader.place(section, event.nativeEvent.layout.y),
  };
}
