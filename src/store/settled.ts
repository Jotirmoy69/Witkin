/** settled — when work that nobody is waiting for may run, so the first screen has the phone to itself. */

/** From the first screen being shown until it has drawn its covers and can be scrolled. */
const SETTLE_MS = 4000;

let settled: Promise<void> | null = null;

/** Resolves once the app has been open for a moment and is not busy. */
export function appSettled(): Promise<void> {
  settled ??= new Promise<void>((resolve) => {
    setTimeout(() => void breathe().then(resolve), SETTLE_MS);
  });
  return settled;
}

/**
 * Lets touches and drawing go first between two pieces of long work. Not a timer where
 * that can be helped: Android stops those while the app is in the background.
 */
export function breathe(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => resolve(), { timeout: 300 });
    else setTimeout(resolve, 0);
  });
}
