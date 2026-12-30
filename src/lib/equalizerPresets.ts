/** Equalizer presets, fitted to whatever bands the device has. Pure logic. */

export const PRESETS = [
  { id: 'flat', label: 'Flat', curve: [[1000, 0]] },
  { id: 'bass', label: 'Bass boost', curve: [[60, 6], [230, 4], [910, 0]] },
  { id: 'treble', label: 'Treble boost', curve: [[910, 0], [3600, 3], [14000, 5]] },
  { id: 'vocal', label: 'Vocal', curve: [[60, -2], [230, 0], [910, 3], [3600, 3], [14000, 0]] },
  { id: 'loud', label: 'Loudness', curve: [[60, 5], [230, 2], [910, -1], [3600, 2], [14000, 4]] },
] as const;

export type PresetId = (typeof PRESETS)[number]['id'] | 'custom';

export interface Bands {
  /** Centre frequencies in Hz. */
  frequencies: number[];
  /** Level range in millibels (1 dB = 100). */
  min: number;
  max: number;
}

/** Gain in dB at a frequency: a straight line between points on a log scale, level past the ends. */
function gainAt(curve: readonly (readonly [number, number])[], hz: number) {
  const next = curve.findIndex(([f]) => f >= hz);
  if (next === -1) return curve[curve.length - 1][1];
  if (next === 0) return curve[0][1];
  const [f0, g0] = curve[next - 1];
  const [f1, g1] = curve[next];
  return g0 + ((g1 - g0) * Math.log(hz / f0)) / Math.log(f1 / f0);
}

/** The level of each band in millibels. */
export function levelsFor(preset: PresetId, custom: number[], bands: Bands): number[] {
  const curve = PRESETS.find((p) => p.id === preset)?.curve;
  return bands.frequencies.map((hz, i) => {
    const level = curve ? gainAt(curve, hz) * 100 : (custom[i] ?? 0);
    return Math.round(Math.max(bands.min, Math.min(bands.max, level)));
  });
}
