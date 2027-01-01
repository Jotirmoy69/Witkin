/** A cover shrunk to a few pixels, to take its colour from. */

const SIZE = 32;

export async function coverPixels(uri: string): Promise<ArrayLike<number> | null> {
  const response = await fetch(uri);
  if (!response.ok) return null;
  const image = await createImageBitmap(await response.blob(), { resizeWidth: SIZE, resizeHeight: SIZE });
  const context = new OffscreenCanvas(SIZE, SIZE).getContext('2d');
  context?.drawImage(image, 0, 0);
  image.close();
  return context?.getImageData(0, 0, SIZE, SIZE).data ?? null;
}
