import { useEffect, useState } from 'react';

import { searchSuggestions } from '@/lib/searchSuggestions';

/** Ways to finish what is being typed; none when they cannot be had, as the songs matter more. */
export function useSearchSuggestions(words: string, most: number): string[] {
  const [found, setFound] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const settle = (next: string[]) => {
      if (!controller.signal.aborted) setFound(next);
    };
    (words ? searchSuggestions(words, controller.signal) : Promise.resolve([])).then(settle, () => settle([]));
    return () => controller.abort();
  }, [words]);

  return words ? found.filter((item) => item.toLowerCase() !== words.toLowerCase()).slice(0, most) : [];
}
