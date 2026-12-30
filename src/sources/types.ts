export type SourceId = 'youtube' | 'jiosaavn';

export interface Track {
  source: SourceId;
  /** ID within its source (YouTube video ID or JioSaavn song ID). */
  id: string;
  title: string;
  artist: string;
  album?: string;
  artwork: string;
  /** Seconds; 0 when the source does not say. */
  duration: number;
}

export interface AudioStream {
  url: string;
  mimeType: string;
  /** kbps */
  bitrate: number;
  /** Total size, needed to fetch YouTube audio in ranges. */
  contentLength?: number;
  userAgent?: string;
  /** Epoch milliseconds after which the URL must be resolved again. */
  expiresAt: number;
}

export type Quality = 'low' | 'medium' | 'high';

export interface MusicSource {
  id: SourceId;
  search(query: string, signal?: AbortSignal): Promise<Track[]>;
  stream(trackId: string, quality: Quality, signal?: AbortSignal): Promise<AudioStream>;
  /** Start a new session after the server refuses the current one. */
  reset?(): void;
}

/** Thrown for a failed or unusable response, so the UI can show a real error. */
export class SourceError extends Error {
  readonly source: SourceId;
  constructor(source: SourceId, message: string) {
    super(message);
    this.name = 'SourceError';
    this.source = source;
  }
}
