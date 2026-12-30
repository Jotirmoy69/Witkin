// Live check of both sources: npm run test:sources
const { sources, fetchAudio } = require('../.sources-build/index.js');

const QUERIES = {
  youtube: ['despacito', 'shape of you', 'arijit singh', 'taylor swift', 'bts dynamite', 'lofi beats',
    'ed sheeran perfect', 'believer imagine dragons', 'coke studio bangla', 'artcell', 'the weeknd',
    'gangnam style', 'baby shark', 'queen bohemian rhapsody', 'eminem lose yourself'],
  jiosaavn: ['arijit singh', 'tum hi ho', 'kesariya', 'shape of you', 'anupam roy'],
};

async function check(source, query) {
  const [track] = await sources[source].search(query);
  if (!track) throw new Error('no search results');
  let bytes = 0;
  const stream = await fetchAudio(track, 'high', (chunk) => {
    bytes += chunk.byteLength;
  });
  if (stream.contentLength && bytes !== stream.contentLength) throw new Error('short file');
  return `${track.title} | ${track.artist} | ${track.duration}s | ${stream.bitrate}kbps | ${(bytes / 1e6).toFixed(1)} MB`;
}

(async () => {
  let failed = 0;
  let total = 0;
  for (const [source, queries] of Object.entries(QUERIES)) {
    for (const query of queries) {
      total++;
      try {
        console.log('ok  ', source, query, '->', await check(source, query));
      } catch (error) {
        failed++;
        console.log('FAIL', source, query, '->', error.message);
      }
    }
  }
  console.log(`${total - failed}/${total} passed`);
  process.exit(failed ? 1 : 0);
})();
