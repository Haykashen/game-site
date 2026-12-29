import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'));
const route = process.argv[2] ?? 'src/pages/GamesPage.tsx';
if (!manifest[route]) throw Error('Route is not present in the build manifest.');
const seen = new Set();
function collect(key) {
  if (seen.has(key)) return;
  seen.add(key);
  for (const dependency of manifest[key]?.imports ?? []) collect(dependency);
}
collect('index.html'); collect(route);
const files = [...new Set(['index.html', ...[...seen].flatMap(key => [manifest[key].file, ...(manifest[key].css ?? []), ...(manifest[key].assets ?? [])])])];
const total = files.reduce((result, file) => {
  const bytes = readFileSync('dist/' + file);
  result.bytes += bytes.length; result.gzipBytes += gzipSync(bytes).length;
  return result;
}, {bytes:0, gzipBytes:0});
console.log(JSON.stringify({route, htmlBytes:readFileSync('dist/index.html').length, files:files.length, ...total, note:'Static initial route dependencies; excludes API, external fonts, user photos and modules opened later.'}, null, 2));
