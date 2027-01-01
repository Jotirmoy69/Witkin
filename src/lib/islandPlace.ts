/** Where the compact Dynamic Island belongs on a screen, and how big it is there. */

/** A camera in the top of the screen, in points. */
export interface Camera {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * The compact island of an iPhone 18 Pro. Apple gives no numbers for it: these are the
 * iPhone 17 Pro's (230 by 36.67, around a 125 wide camera) with the camera 35% narrower.
 */
export const COMPACT = { width: 186, height: 36.67 };
/** The Windows app's: an iPhone 17 Pro Max's, with something in it and without. */
export const WINDOW_ISLAND = { compact: 230, resting: 125 };

/** Closer to the edge than this, the camera hangs from it: a droplet or a notch. */
const FROM_EDGE = 1;
/** How far from the middle a camera may be for a centred island to go round it. */
const OFF_CENTRE = 12;
/** Room the island keeps round the camera. */
const AROUND = 4;
/** iPhones with an island have a status bar of at least this; with a notch it is 50 or less. */
const IPHONE_ISLAND_BAR = 51;
const EDGE = 4;
/** Their phones grow a bar of their own round the camera (Dynamic Bar, Dynamic Port), even over an open app. */
const OWN_ISLAND = ['infinix', 'tecno', 'itel'];

/**
 * The top of an island that goes round the camera, or null when it should hang under
 * the status bar: no camera, one in a corner, a droplet or notch it cannot go round,
 * or a phone that keeps an island of its own there.
 */
export function islandTop(screen: { os: string; width: number; statusBar: number; camera: Camera | null; maker?: string | null }): number | null {
  const { os, width, statusBar, camera, maker } = screen;
  if (os === 'ios') return statusBar >= IPHONE_ISLAND_BAR ? (statusBar - COMPACT.height) / 2 : null;
  if (maker && OWN_ISLAND.some((name) => maker.toLowerCase().includes(name))) return null;
  if (!camera || camera.top < FROM_EDGE) return null;
  if (Math.abs((camera.left + camera.right) / 2 - width / 2) > OFF_CENTRE) return null;
  if (camera.right - camera.left > COMPACT.width / 2 || camera.bottom - camera.top + AROUND * 2 > COMPACT.height) return null;
  return Math.max(Math.min(EDGE, camera.top), (camera.top + camera.bottom - COMPACT.height) / 2);
}
