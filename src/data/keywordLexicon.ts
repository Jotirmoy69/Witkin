/**
 * keywordLexicon — the vocabulary the recommendation engine uses to turn raw
 * YouTube video titles into a genre/mood signal.
 *
 * YouTube's Data API gives us no audio features (tempo, energy, valence), so we
 * mine the *title text* instead. GENRE_KEYWORDS is the set of tokens we treat as
 * meaningful taste signal; STOPWORDS is noise stripped before tokenising.
 */

/** Tokens that carry genre / mood / format meaning. Lowercase, single words. */
export const GENRE_KEYWORDS: ReadonlySet<string> = new Set([
  // genres
  'lofi', 'lo-fi', 'hiphop', 'rap', 'pop', 'rock', 'indie', 'jazz', 'blues',
  'classical', 'piano', 'orchestral', 'edm', 'house', 'techno', 'trance',
  'dubstep', 'drill', 'trap', 'rnb', 'soul', 'funk', 'disco', 'metal', 'punk',
  'country', 'folk', 'acoustic', 'electronic', 'synthwave', 'ambient', 'reggae',
  'afrobeat', 'latin', 'kpop', 'phonk', 'grunge', 'gospel', 'opera',
  // moods / contexts
  'chill', 'relax', 'relaxing', 'study', 'focus', 'sleep', 'calm', 'sad',
  'happy', 'energetic', 'workout', 'gym', 'party', 'romantic', 'love',
  'motivational', 'epic', 'dark', 'dreamy', 'nostalgic', 'summer', 'night',
  'morning', 'rainy', 'cozy', 'aesthetic', 'vibe', 'vibes', 'mood',
  // formats / qualities
  'instrumental', 'remix', 'live', 'cover', 'acapella', 'unplugged',
  'slowed', 'reverb', 'sped', 'mix', 'radio', 'mashup', 'extended', 'session',
]);

/** Noise tokens stripped from titles before keyword extraction. */
export const STOPWORDS: ReadonlySet<string> = new Set([
  'official', 'video', 'audio', 'lyric', 'lyrics', 'hd', 'hq', '4k', '8k',
  'mv', 'ft', 'feat', 'featuring', 'prod', 'by', 'the', 'a', 'an', 'of',
  'and', 'with', 'in', 'on', 'for', 'to', 'from', 'remastered', 'version',
  'new', 'music', 'song', 'songs', 'full', 'theme', 'ost', 'visualizer',
  'explicit', 'clean', 'edit', 'original', 'release', 'records', 'vevo',
  'topic', 'youtube', 'free', 'download', 'now', 'out', 'feat.', 'x',
]);

/** Strip bracketed noise ("(Official Video)", "[Lyrics]") and punctuation. */
export function tokenizeTitle(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ') // drop bracketed segments
    .replace(/[^a-z0-9\s-]/g, ' ') // drop punctuation
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

/** Keep only tokens that are recognised genre/mood signal. */
export function genreTokens(title: string): string[] {
  return tokenizeTitle(title).filter((t) => GENRE_KEYWORDS.has(t));
}
