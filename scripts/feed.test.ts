import test from 'node:test';
import assert from 'node:assert/strict';
import { CommunityFeedPager, clearCommunityFeeds, getCommunityFeedPager } from '../src/lib/communityFeedPager.ts';
import { decodeFeedCursor, feedCursorWhere } from '../server/src/feed/routes.ts';
import type { CommunityFeedItem, CommunityFeedPage } from '@discvault/shared';
import { legacyCommunityFeedUrl } from '../src/lib/communityRoutes.ts';

test('legacy news, showcase and collection publishing links retain their destination in the unified feed', () => {
  assert.equal(legacyCommunityFeedUrl('news', '?item=story'), '/feed?type=news&news=story');
  assert.equal(legacyCommunityFeedUrl('showcase', '?post=copy'), '/feed?post=copy&type=showcase');
  const compose = new URL(legacyCommunityFeedUrl('showcase', '?copyId=my-copy'), 'https://test.invalid');
  assert.equal(compose.searchParams.get('copyId'), 'my-copy');
  assert.equal(compose.searchParams.get('compose'), '1');
  assert.equal(compose.searchParams.get('create'), 'showcase');
  assert.equal(new URL(legacyCommunityFeedUrl('news', '?compose=1&game=game'), 'https://test.invalid').searchParams.get('game'), 'game');
});
const item = (id: string, kind: 'news' | 'showcase' = 'news') => ({kind, id, at: '2026-12-01T10:00:00.000Z', post: {id}} as CommunityFeedItem);

test('feed cursor is bound to the selected type and rejects invalid or future snapshots', () => {
  const cursor = {anchor: '2026-12-01T12:00:00.000Z', at: '2026-12-01T10:00:00.000Z', kind: 'news', id: 'id', type: 'all'};
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  assert.deepEqual(decodeFeedCursor(encode(cursor), 'all'), cursor);
  assert.throws(() => decodeFeedCursor(encode(cursor), 'news'));
  assert.throws(() => decodeFeedCursor('invalid', 'all'));
  assert.throws(() => decodeFeedCursor(encode({...cursor, anchor: '2099-01-01T00:00:00.000Z'}), 'all'));
  const same = feedCursorWhere('publishedAt','news',cursor as any,new Date(cursor.anchor));
  assert.deepEqual((same.AND[1] as any).OR[1], {publishedAt: new Date(cursor.at), id: {lt: 'id'}});
  const nextKind = feedCursorWhere('createdAt','showcase',cursor as any,new Date(cursor.anchor));
  assert.deepEqual((nextKind.AND[1] as any).OR[1], {createdAt: new Date(cursor.at)});
});

test('next page is fetched once; retry preserves cards and uses the same cursor', async () => {
  const calls: (string | null)[] = []; let fail = true;
  const pager = new CommunityFeedPager(async cursor => {
    calls.push(cursor);
    if (!cursor) return {items: [item('same','news')], nextCursor: 'page-2'};
    if (fail) {fail = false; throw new Error('offline');}
    return {items: [item('same','showcase'), item('same','news')], nextCursor: null};
  });
  await Promise.all([pager.ensure(),pager.ensure()]);
  assert.equal(calls.length, 1);
  await pager.loadNext();
  assert.equal(pager.getSnapshot().items.length, 1);
  assert.equal(pager.getSnapshot().error, 'offline');
  await pager.loadNext(); assert.equal(calls.length, 2);
  await pager.loadNext(true);
  assert.deepEqual(calls, [null,'page-2','page-2']);
  assert.equal(pager.getSnapshot().items.length, 2);
  await pager.loadNext(); assert.equal(calls.length, 3);
});

test('return navigation reuses a loaded feed and position, account reset discards it', async () => {
  const original = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => {calls++;return new Response(JSON.stringify({items:[item('loaded')],nextCursor:null}));};
  clearCommunityFeeds();
  try {
    const first = getCommunityFeedPager('owner:user','all');
    await first.ensure(); first.scrollY = 500; first.dispose();
    const returned = getCommunityFeedPager('owner:user','all');
    await returned.ensure(); assert.equal(calls, 1); assert.equal(returned.scrollY, 500);
    const other = getCommunityFeedPager('another:user','all'); await other.ensure(); assert.equal(calls, 2);
    clearCommunityFeeds(); const restarted = getCommunityFeedPager('owner:user','all'); await restarted.ensure();
    assert.equal(calls, 3); assert.equal(restarted.scrollY, 0);
  } finally {clearCommunityFeeds();globalThis.fetch = original;}
});

test('refresh discards a late response from a cancelled request and rejects looping cursors', async () => {
  let release!: (value: CommunityFeedPage) => void; let calls = 0;
  const pager = new CommunityFeedPager(async () => ++calls === 1 ? new Promise(resolve => {release = resolve;}) : {items:[item('fresh')],nextCursor:null});
  const old = pager.ensure(); await pager.refresh(); release({items:[item('old')],nextCursor:'stale'}); await old;
  assert.deepEqual(pager.getSnapshot().items.map(post => post.id), ['fresh']);
  const broken = new CommunityFeedPager(async cursor => ({items:[item(cursor ?? 'first')],nextCursor:'same'}));
  await broken.ensure(); await broken.loadNext(); assert.match(broken.getSnapshot().error!, /повторил/);
});
