/** What people search for that begins with these words, from YouTube's own search box. */

const URL = 'https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&oe=utf-8&q=';

export async function searchSuggestions(words: string, signal: AbortSignal): Promise<string[]> {
  const response = await fetch(URL + encodeURIComponent(words), { signal });
  if (!response.ok) throw new Error(`Suggestions returned ${response.status}`);
  const answer: unknown = await response.json();
  const found: unknown = Array.isArray(answer) ? answer[1] : null;
  return Array.isArray(found) ? found.filter((item): item is string => typeof item === 'string') : [];
}
