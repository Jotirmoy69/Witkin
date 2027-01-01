/** Only the desktop app reads a cover's pixels; see coverPixels.web.ts. */
export async function coverPixels(_uri: string): Promise<ArrayLike<number> | null> {
  return null;
}
