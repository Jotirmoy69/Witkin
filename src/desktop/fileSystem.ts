/**
 * Stands in for expo-file-system on web, which has none (see metro.config.js).
 * It holds only the parts this app uses, and keeps files in the Windows app's folder.
 */

import { desktop } from '@/desktop/bridge';

type Part = string | File | Directory;

const ROOT = 'app://witkins/files';

function call<T = void>(operation: string, ...args: unknown[]): T {
  if (!desktop) throw new Error('Files are not available in a browser');
  return desktop.file<T>(operation, ...args);
}

/** The first part is an address; the rest are names under it. */
const join = ([first, ...names]: Part[]) =>
  [typeof first === 'string' ? first : first.uri, ...names.map((name) => encodeURIComponent(String(name)))].join('/');

export enum FileMode {
  ReadOnly = 'r',
}

export class Directory {
  readonly uri: string;
  constructor(...parts: Part[]) {
    this.uri = join(parts);
  }
  get exists() {
    return !!desktop && call<boolean>('isFolder', this.uri);
  }
  create() {
    call('makeFolder', this.uri);
  }
  delete() {
    call('remove', this.uri);
  }
}

export class File {
  uri: string;
  constructor(...parts: Part[]) {
    this.uri = join(parts);
  }
  get size() {
    return desktop ? call<number | null>('fileSize', this.uri) : null;
  }
  get exists() {
    return this.size !== null;
  }
  create() {
    call('empty', this.uri);
  }
  delete() {
    call('remove', this.uri);
  }
  async move(to: File) {
    call('move', this.uri, to.uri);
    this.uri = to.uri;
  }
  async copy(to: File) {
    call('copy', this.uri, to.uri);
  }
  /** Writing only: each piece goes after the last. */
  open() {
    return {
      writeBytes: (bytes: Uint8Array) => call('append', this.uri, bytes),
      close: () => {},
    };
  }

  static async downloadFileAsync(
    url: string,
    to: File,
    options?: { onProgress?: (progress: { bytesWritten: number; totalBytes: number }) => void },
  ): Promise<File> {
    const response = await fetch(url);
    if (!response.ok || !response.body) throw new Error(`Download refused (${response.status})`);
    const totalBytes = Number(response.headers.get('content-length')) || -1;
    // Kept under another name until whole, so half a song is never taken for one.
    const part = new File(`${to.uri}.part`);
    part.create();
    try {
      const reader = response.body.getReader();
      let bytesWritten = 0;
      for (let piece = await reader.read(); !piece.done; piece = await reader.read()) {
        call('append', part.uri, piece.value);
        bytesWritten += piece.value.byteLength;
        options?.onProgress?.({ bytesWritten, totalBytes });
      }
      if (totalBytes > 0 && bytesWritten !== totalBytes) throw new Error('The download was cut short');
    } catch (error) {
      part.delete();
      throw error;
    }
    await part.move(to);
    return to;
  }
}

export const Paths = {
  cache: new Directory(ROOT, 'cache'),
  document: new Directory(ROOT, 'documents'),
};
