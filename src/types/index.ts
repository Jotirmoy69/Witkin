/**
 * Domain & API types. No `any` anywhere in the app — every external payload is
 * modelled here.
 */

/* -------------------------------------------------------------------------- */
/* Domain                                                                     */
/* -------------------------------------------------------------------------- */

/** A playable track. `id` is the YouTube video id. */
export interface Song {
  /** Added by Smart Shuffle rather than picked by the listener. */
  suggested?: boolean;
  id: string;
  /** Where the audio comes from; missing means YouTube. 'local' is a file already on the phone. */
  source?: 'youtube' | 'jiosaavn' | 'local';
  title: string;
  /** Channel title / artist name. */
  artist: string;
  /** Best-available thumbnail URL. */
  thumbnail: string;
  /** Direct MP3/stream URL. Required for offline downloads. */
  audioUrl?: string;
  /** Local app-document URI once this song has been downloaded. */
  localUri?: string;
  /** Human-readable duration, e.g. "3:45". Empty string until resolved. */
  duration: string;
  /** Duration in whole seconds, or null when not yet resolved. */
  durationSeconds: number | null;
}

/** A song an import could not find: listed, greyed out, but never played. */
export interface MissingSong {
  title: string;
  artist: string;
  /** Seconds, to tell the song from others with its name. */
  duration: number;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  /** A picture the listener chose, as a small data URI so it travels with the playlist. */
  cover?: string;
  /** Kept at the top of Library. */
  pinned?: boolean;
  /** The code this playlist was last shared under. */
  shareCode?: string;
  /** The code it was copied from, when a friend shared it. */
  sharedFrom?: string;
  songs: Song[];
  missing?: MissingSong[];
  /** Created timestamp (ms epoch) for stable ordering. */
  createdAt: number;
}

export type RepeatMode = 'off' | 'all' | 'one';

/* -------------------------------------------------------------------------- */
/* Recommendation engine                                                      */
/* -------------------------------------------------------------------------- */

/**
 * A taste profile derived locally from the user's signals (recent
 * plays, queue, followed artists). The recommendation engine scores candidate
 * tracks against this profile. Built by `buildTasteProfile` in
 * `src/lib/recommendations.ts`.
 */
export interface TasteProfile {
  /** artist name (lowercased) -> affinity weight 0..1 */
  artistAffinity: Record<string, number>;
  /** genre/mood token -> weight 0..1 */
  keywordWeights: Record<string, number>;
  /** ids already heard/queued — excluded from candidates */
  excludeIds: string[];
  /** ranked top artists (original casing) for "Made For You" clustering */
  topArtists: string[];
  /** ranked top keywords for shelf seeding */
  topKeywords: string[];
}

/** A scored candidate produced during ranking. */
export interface ScoredSong {
  song: Song;
  score: number;
  /** true when injected as an exploration / discovery pick (Smart Shuffle style). */
  discovery: boolean;
}

/** A horizontal "shelf" of songs on Home (Daily Mix / Made For You style). */
export interface Shelf {
  id: string;
  title: string;
  subtitle: string;
  /** seed used to (re)build this shelf — an artist name or keyword. */
  seed: string;
  songs: Song[];
}


/* -------------------------------------------------------------------------- */
/* YouTube Data API v3 — search.list                                          */
/* -------------------------------------------------------------------------- */

export interface YouTubeThumbnail {
  url: string;
  width: number;
  height: number;
}

export interface YouTubeThumbnails {
  default?: YouTubeThumbnail;
  medium?: YouTubeThumbnail;
  high?: YouTubeThumbnail;
  standard?: YouTubeThumbnail;
  maxres?: YouTubeThumbnail;
}

export interface YouTubeSearchSnippet {
  title: string;
  channelTitle: string;
  description: string;
  publishedAt: string;
  thumbnails: YouTubeThumbnails;
}

export interface YouTubeSearchId {
  kind: string;
  videoId?: string;
}

export interface YouTubeSearchItem {
  id: YouTubeSearchId;
  snippet: YouTubeSearchSnippet;
}

export interface YouTubeSearchResponse {
  items: YouTubeSearchItem[];
  nextPageToken?: string;
  pageInfo: { totalResults: number; resultsPerPage: number };
}

/* -------------------------------------------------------------------------- */
/* YouTube Data API v3 — videos.list (contentDetails)                         */
/* -------------------------------------------------------------------------- */

export interface YouTubeVideoContentDetails {
  /** ISO-8601 duration, e.g. "PT3M45S". */
  duration: string;
}

export interface YouTubeVideoItem {
  id: string;
  contentDetails: YouTubeVideoContentDetails;
}

export interface YouTubeVideosResponse {
  items: YouTubeVideoItem[];
}

/* -------------------------------------------------------------------------- */
/* API error model                                                            */
/* -------------------------------------------------------------------------- */

export type ApiErrorKind = 'network' | 'missingKey' | 'quota' | 'unknown';

export class YouTubeApiError extends Error {
  readonly kind: ApiErrorKind;

  constructor(kind: ApiErrorKind, message: string) {
    super(message);
    this.name = 'YouTubeApiError';
    this.kind = kind;
  }
}
