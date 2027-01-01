/** What the Windows app's own process offers the page; see `desktop/preload.js`. */

export interface DesktopBridge {
  version: string;
  /** Colours the strip behind the window buttons. */
  frame: (color: string, symbols: string) => void;
  /** This computer's name. */
  name: string;
  /** Opens the browser to sign in; neither field is set when it was given up. */
  signIn: (url: string) => Promise<{ code?: string | null; error?: string }>;
  cancelSignIn: () => void;
  /** The version of a newer release, or null. */
  findUpdate: () => Promise<string | null>;
  downloadUpdate: (onProgress: (fraction: number) => void) => Promise<void>;
  /** Closes the app, installs the downloaded update and opens it again. */
  installUpdate: () => Promise<void>;
  /** Runs when the window is being closed, which waits for it, though not for long. */
  onClosing: (finish: () => Promise<void>) => void;
  file: <T>(operation: string, ...args: unknown[]) => T;
}

/** Undefined on phones and in an ordinary browser. */
export const desktop = (globalThis as { witkinsDesktop?: DesktopBridge }).witkinsDesktop;

export const isDesktop = desktop !== undefined;
