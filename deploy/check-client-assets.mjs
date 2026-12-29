import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

/** Verify that SEO HTML and every lazy JS/CSS file belong to a usable release. */
export async function checkClientAssets(origin, manifest, request = fetch) {
  const base = new URL(origin);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.pathname !== '/' || base.search || base.hash) throw Error('Expected a website origin.');
  const files = [...new Set(Object.values(manifest).flatMap(entry => [entry.file, ...(entry.css ?? [])]).filter(file => /\.(?:js|css)$/.test(file)))];
  if (!files.length) throw Error('Build manifest has no JS/CSS assets.');
  for (const file of files) if (!/^assets\/[A-Za-z0-9_./-]+$/.test(file) || file.split('/').includes('..')) throw Error('Invalid asset path in build manifest.');
  const page = await request(new URL('/games', base), {signal: AbortSignal.timeout(20000)});
  if (!page.ok || !page.headers.get('content-type')?.includes('text/html')) throw Error('Public page is not HTML.');
  const html = await page.text();
  const entry = manifest['index.html'];
  if (!entry || !html.includes(`/${entry.file}`) || !(entry.css ?? []).every(file => html.includes(`/${file}`))) throw Error('Public HTML does not reference this release.');
  if (!/no-store|no-cache/.test(page.headers.get('cache-control') ?? '')) throw Error('Public HTML must be revalidated.');
  let next = 0;
  await Promise.all(Array.from({length: Math.min(6, files.length)}, async () => {
    while (next < files.length) {
      const file = files[next++];
      const response = await request(new URL('/' + file, base), {method: 'HEAD', signal: AbortSignal.timeout(20000)});
      const type = response.headers.get('content-type') ?? '';
      if (!response.ok || !(file.endsWith('.js') ? /(?:java|ecma)script/.test(type) : type.includes('text/css'))) throw Error(`Missing or invalid asset: ${file}`);
      if (!/immutable/.test(response.headers.get('cache-control') ?? '')) throw Error(`Asset is not cached immutably: ${file}`);
    }
  }));
  const missing = await request(new URL('/assets/__missing_asset_check__.js', base), {method: 'HEAD', signal: AbortSignal.timeout(20000)});
  if (missing.status !== 404 || missing.headers.get('content-type')?.includes('text/html') || /immutable/.test(missing.headers.get('cache-control') ?? '')) throw Error('Missing assets must return a non-cacheable 404, never application HTML.');
  return files.length;
}

if (process.argv[1] === '-' || (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)) {
  try {
    const [origin, filename] = process.argv.slice(2);
    if (!origin || !filename) throw Error('Usage: check-client-assets.mjs ORIGIN MANIFEST');
    const count = await checkClientAssets(origin, JSON.parse(await readFile(filename, 'utf8')));
    console.log(`Verified ${count} client JS/CSS assets, release HTML and cache headers.`);
  } catch (error) {console.error(error.message); process.exitCode = 1;}
}
