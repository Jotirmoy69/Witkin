/**
 * The outline of a round button with a box growing out of it, joined by soft necks as
 * if both were liquid. It is worked out instead of blurred, as blurring every frame is
 * too slow for an older tablet.
 */

/** How far the box's near corner sits from the middle of the button, in button radii. */
const TUCK = 0.35;

export interface Gooey {
  /** The middle of the button. */
  cx: number;
  cy: number;
  /** The button's radius. */
  r: number;
  /** The box, measured from its corner inside the button. */
  width: number;
  height: number;
  /** Which way the box grows: 1 is right or down, -1 is left or up. */
  sx: 1 | -1;
  sy: 1 | -1;
  /** The roundness of the box's corners and of the necks. */
  corner: number;
  neck: number;
}

/** The smallest box, which is still hidden behind the button. */
export const seed = (r: number) => {
  'worklet';
  return { width: r * 1.287, height: r * 0.587 };
};

export const tuck = (r: number) => r * TUCK;

export function gooeyPath({ cx, cy, r, width, height, sx, sy, corner, neck }: Gooey): string {
  'worklet';
  if (r < 0.5) return 'M0 0';
  const a = r * TUCK;
  const start = { width: r * 1.287, height: r * 0.587 };
  // Nothing has come out yet: only the drop.
  if (height < start.height * 1.15) {
    const side = `A${r.toFixed(2)} ${r.toFixed(2)} 0 1 1`;
    return `M${cx - r} ${cy}${side} ${cx + r} ${cy}${side} ${cx - r} ${cy}Z`;
  }
  const w = Math.max(width, start.width);
  const h = Math.max(height, start.height);

  // Drawn as a box up and to the right of the button, then mirrored. Here y grows upwards.
  const f = Math.max(0.01, Math.min(neck, (h - start.height) * 0.3, (w - start.width) * 0.3));
  const reach = r + f;
  // Where the necks meet the near side (at x = -a) and the underside (at y = a) of the box.
  const sideY = Math.sqrt(reach * reach - (a + f) * (a + f));
  const underX = Math.sqrt(reach * reach - (a - f) * (a - f));
  const right = w - a;
  const top = h + a;

  const far = Math.max(0.01, Math.min(corner, h, w / 2));
  const near = Math.max(0.01, Math.min(corner, top - sideY, right - far + a));
  const under = Math.max(0.01, Math.min(corner, right - underX, h - far));

  const at = (x: number, y: number) => `${(cx + sx * x).toFixed(2)} ${(cy + sy * y).toFixed(2)}`;
  // Mirroring once turns every curve the other way round.
  const out = sx * sy === -1 ? 1 : 0;
  const arc = (radius: number, bulge: boolean, x: number, y: number, large = 0) =>
    `A${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${large} ${bulge ? out : 1 - out} ${at(x, y)}`;
  const onButton = r / reach;

  return [
    `M${at(-a, sideY)}`,
    `L${at(-a, top - near)}`,
    arc(near, true, -a + near, top),
    `L${at(right - far, top)}`,
    arc(far, true, right, top - far),
    `L${at(right, a + under)}`,
    arc(under, true, right - under, a),
    `L${at(underX, a)}`,
    arc(f, false, underX * onButton, (a - f) * onButton),
    arc(r, true, (-a - f) * onButton, sideY * onButton, 1),
    arc(f, false, -a, sideY),
    'Z',
  ].join('');
}
