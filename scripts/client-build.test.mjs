import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync, existsSync} from 'node:fs';
import {checkClientAssets} from '../deploy/check-client-assets.mjs';

const html = readFileSync('dist/index.html', 'utf8');
const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'));
const closure = (root, seen = new Set()) => {
  if (seen.has(root)) return seen;
  seen.add(root);
  for (const dependency of manifest[root]?.imports ?? []) closure(dependency, seen);
  return seen;
};

test('production HTML references real external JS/CSS and contains no embedded application bundle', () => {
  assert.ok(Buffer.byteLength(html) < 50000, 'Application code must not be inlined into HTML.');
  const entry = manifest['index.html'];
  assert.ok(html.includes('/' + entry.file));
  assert.ok(entry.css.length);
  for (const file of entry.css) assert.ok(html.includes('/' + file));
  assert.doesNotMatch(html, /<style\b|href="data:/);
  for (const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (!script[1].includes('src=')) assert.ok(Buffer.byteLength(script[2]) < 1024, 'Only the small pre-paint theme bootstrap may stay inline.');
  }
  for (const entry of Object.values(manifest)) {
    for (const file of [entry.file, ...(entry.css ?? []), ...(entry.assets ?? [])]) assert.ok(existsSync('dist/' + file), `Missing build file: ${file}`);
  }
});

test('pages and the moderator editor load on demand, outside the initial catalogue dependency graph', () => {
  const pages = Object.entries(manifest).filter(([name]) => name.startsWith('src/pages/'));
  assert.ok(pages.length >= 20);
  for (const [name, entry] of pages) assert.equal(entry.isDynamicEntry, true, name);
  for (const name of closure('index.html')) assert.ok(!name.startsWith('src/pages/'), name);
  const catalogue = closure('src/pages/GamesPage.tsx');
  assert.ok(![...catalogue].some(name => /AdminRecordDialog|AdminUsersPage|AdminAnalyticsPage/.test(name)));
});

function originFixture({missing, wrongType, cache = true, staleHtml = false, missingStatus = 404} = {}) {
  const seen = [];
  const request = async (url) => {
    const path = new URL(url).pathname;
    seen.push(path);
    if (path === '/games') return new Response(staleHtml ? '<html>old release</html>' : html, {headers: {'content-type':'text/html', 'cache-control':'no-store'}});
    if (path.includes('__missing_asset_check__')) return new Response(null, {status: missingStatus, headers: {'cache-control':'no-store'}});
    if (path === missing) return new Response(null, {status:404});
    return new Response(null, {headers: {'content-type':wrongType ? 'text/html' : path.endsWith('.css') ? 'text/css' : 'text/javascript', 'cache-control':cache ? 'public, max-age=31536000, immutable' : 'no-store'}});
  };
  return {request, seen};
}

test('release verification checks every lazy module and rejects unavailable chunks, SPA fallbacks and stale HTML', async () => {
  const valid = originFixture();
  const count = await checkClientAssets('https://test.invalid', manifest, valid.request);
  assert.ok(count > 20);
  for (const entry of Object.values(manifest).filter(entry => entry.isDynamicEntry)) assert.ok(valid.seen.includes('/' + entry.file));
  const file = '/' + manifest['src/pages/GamesPage.tsx'].file;
  for (const options of [{missing:file}, {wrongType:true}, {cache:false}, {staleHtml:true}, {missingStatus:200}]) {
    await assert.rejects(checkClientAssets('https://test.invalid', manifest, originFixture(options).request));
  }
  await assert.rejects(checkClientAssets('https://test.invalid', {bad:{file:'assets/../private.js'}}, valid.request), /Invalid asset path/);
});
