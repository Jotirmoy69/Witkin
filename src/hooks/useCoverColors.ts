import { useEffect, useState } from 'react';

import { coverPixels } from '@/desktop/coverPixels';
import { coverColors, PLAIN_COVER, type CoverColors } from '@/lib/coverColor';

/** A cover's colours; the previous song's stay until the new ones are known. */
export function useCoverColors(uri: string): CoverColors {
  const [found, setFound] = useState(PLAIN_COVER);

  useEffect(() => {
    let current = true;
    const settle = (next: CoverColors) => {
      if (current) setFound(next);
    };
    (uri ? coverPixels(uri) : Promise.resolve(null)).then(
      (pixels) => settle(pixels ? coverColors(pixels) : PLAIN_COVER),
      () => settle(PLAIN_COVER),
    );
    return () => {
      current = false;
    };
  }, [uri]);

  return found;
}
