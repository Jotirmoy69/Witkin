/** The colours of the full-size lyrics, taken from a song's cover. */

export interface CoverColors {
  /** Behind the words: the cover's main colour, dark enough for white on top. */
  back: string;
  /** Words that are not being sung: the same colour, nearly white. */
  tint: string;
}

/** For a cover with no colour to speak of. */
export const PLAIN_COVER: CoverColors = { back: '#2b2a28', tint: '#d8d3cc' };

const BINS = 24;
const MIN_SATURATION = 0.18;
/** At least this share of the cover must be coloured. */
const MIN_COLOURED = 0.04;

function hex(hue: number, saturation: number, lightness: number) {
  const reach = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const value = lightness - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** `pixels` is red, green, blue and alpha for each pixel, as a canvas gives them. */
export function coverColors(pixels: ArrayLike<number>): CoverColors {
  const bins = Array.from({ length: BINS }, () => ({ weight: 0, saturation: 0, hue: 0 }));
  let coloured = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255];
    const max = Math.max(r, g, b);
    const range = max - Math.min(r, g, b);
    // Near-black has a hue only by accident.
    if (max < 0.15 || range / max < MIN_SATURATION) continue;
    const turn = max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    const bin = bins[Math.floor((turn / 6) * BINS) % BINS];
    const weight = range;
    bin.weight += weight;
    bin.hue += turn * 60 * weight;
    bin.saturation += (range / max) * weight;
    coloured += 1;
  }
  const best = bins.reduce((a, b) => (b.weight > a.weight ? b : a));
  if (coloured < (pixels.length / 4) * MIN_COLOURED || best.weight === 0) return PLAIN_COVER;
  const hue = best.hue / best.weight;
  const saturation = best.saturation / best.weight;
  return { back: hex(hue, Math.min(0.85, saturation), 0.18), tint: hex(hue, Math.min(0.9, saturation + 0.2), 0.8) };
}
