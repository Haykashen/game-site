import test from 'node:test';
import assert from 'node:assert/strict';
import { legacyRoutePath } from '../src/lib/routing.ts';
import { shouldResetPageScroll } from '../src/lib/catalogRoutes.ts';
import { collectionAcquisitionLocation, collectionLocation } from '../src/lib/collectionLocation.ts';

test('wishlist tab, search and filters survive opening, editing and closing a copy', () => {
 const shelf = new URLSearchParams('tab=wishlist&q=Dishonored&platform=PS4&region=EUR&condition=8&completeness=CIB&edition=Standard');
 const opened = new URL(collectionLocation(shelf,'edition/id'), 'https://example.com');
 assert.equal(opened.pathname,'/collection/edition%2Fid');
 assert.deepEqual(Object.fromEntries(opened.searchParams),Object.fromEntries(shelf));
 const editing = new URL(collectionLocation(opened.searchParams,'edition/id',true),'https://example.com');
 assert.equal(editing.searchParams.get('edit'),'1');
 const closed = new URL(collectionLocation(editing.searchParams),'https://example.com');
 assert.equal(closed.pathname,'/collection');
 assert.deepEqual(Object.fromEntries(closed.searchParams),Object.fromEntries(shelf));
 assert.equal(collectionLocation(new URLSearchParams('edit=1&editionId=seed')), '/collection');
 assert.equal(collectionLocation(shelf,'new').includes('tab=wishlist'),true);
});
test('opening, changing and closing a collection drawer preserves the shelf scroll', () => {
 for(const [from,to] of [['/collection','/collection/copy'],['/collection/copy','/collection'],['/collection/a','/collection/b'],['/collection','/collection/new']]) assert.equal(shouldResetPageScroll(from!,to!),false);
 assert.equal(shouldResetPageScroll('/games','/collection'),true);
 assert.equal(shouldResetPageScroll('/collection/a','/games'),true);
});
test('legacy hash links retain the route and query on clean URLs', () => {
 assert.equal(legacyRoutePath('#/games'), '/games');
 assert.equal(legacyRoutePath('#/community/showcase?post=abc'), '/community/showcase?post=abc');
 assert.equal(legacyRoutePath('#/collection/copy?edit=1'), '/collection/copy?edit=1');
 assert.equal(legacyRoutePath('#section'), null);
 assert.equal(legacyRoutePath('#//example.com'), null);
});

test('acquisition opens the existing wishlist editor and cancel returns to the original shelf', () => {
 const source = new URLSearchParams('tab=wishlist&q=Gothic&platform=PS5');
 const destination = new URL(collectionAcquisitionLocation(source, 'existing-edition'), 'https://example.com');
 assert.equal(destination.pathname, '/collection/existing-edition');
 assert.equal(destination.searchParams.get('edit'), '1');
 assert.equal(destination.searchParams.get('acquire'), '1');
 assert.equal(destination.searchParams.get('tab'), 'wishlist');
 assert.equal(collectionLocation(destination.searchParams), '/collection?tab=wishlist&q=Gothic&platform=PS5');
 assert.equal(source.has('acquire'), false);
});
