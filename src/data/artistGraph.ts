/**
 * artistGraph — a hand-seeded artist-similarity adjacency map.
 *
 * YouTube's Data API has no "related artists" endpoint, so the engine leans on
 * this static graph to generate exploration/discovery queries ("fans of X also
 * play Y"). Keys and values are normalised with `normalizeArtist`.
 *
 * The graph is intentionally small but covers the seed catalog plus common
 * neighbours; unknown artists degrade gracefully to keyword-based discovery.
 */

/**
 * Normalise a YouTube channel/artist string to a primary artist key:
 * lowercases, strips "- Topic", and takes the first artist before a comma,
 * "feat", "ft", "x", or "&".
 */
export function normalizeArtist(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s*-\s*topic$/i, '')
    .replace(/\bvevo\b/gi, '')
    .split(/,|&|\bfeat\.?\b|\bft\.?\b|\bx\b|\bwith\b/)[0]
    .replace(/[^a-z0-9\s]/g, '')
    .trim();
}

const GRAPH: Record<string, string[]> = {
  'ludovico einaudi': ['Ólafur Arnalds', 'Max Richter', 'Nils Frahm', 'Yiruma'],
  'lofi girl': ['Chillhop Music', 'Nujabes', 'Idealism', 'Lofi Fruits Music'],
  'chillhop music': ['Lofi Girl', 'Nujabes', 'Jinsang', 'Birocratic'],
  'marconi union': ['Brian Eno', 'Moby', 'Tycho', 'Bonobo'],
  'david kushner': ['Lewis Capaldi', 'Dean Lewis', 'James Arthur', 'Benson Boone'],
  sia: ['Rihanna', 'Katy Perry', 'David Guetta', 'Kesha'],
  'post malone': ['Swae Lee', 'Travis Scott', 'Juice WRLD', '21 Savage'],
  avicii: ['Kygo', 'Alesso', 'Martin Garrix', 'Swedish House Mafia'],
  'ed sheeran': ['James Bay', 'Alec Benjamin', 'Lewis Capaldi', 'Shawn Mendes'],
  'wiz khalifa': ['Charlie Puth', 'Snoop Dogg', 'Juicy J', 'Ty Dolla $ign'],
  'luis fonsi': ['Daddy Yankee', 'J Balvin', 'Maluma', 'Ozuna'],
  'mark ronson': ['Bruno Mars', 'Amy Winehouse', 'Dua Lipa', 'Silk Sonic'],
  onerepublic: ['Imagine Dragons', 'Coldplay', 'The Script', 'OneRepublic'],
  'maroon 5': ['Bruno Mars', 'Adam Levine', 'OneRepublic', 'Charlie Puth'],
  'katy perry': ['Lady Gaga', 'Taylor Swift', 'Kesha', 'Dua Lipa'],
};

/** Similar artists for a raw channel/artist name, or [] if unknown. */
export function similarArtists(rawArtist: string): string[] {
  const key = normalizeArtist(rawArtist);
  if (GRAPH[key]) return GRAPH[key];
  // partial-key fallback (handles "post malone, swae lee" -> "post malone")
  for (const graphKey of Object.keys(GRAPH)) {
    if (key.includes(graphKey) || graphKey.includes(key)) return GRAPH[graphKey];
  }
  return [];
}

export const artistGraph = GRAPH;
