import test from 'node:test';
import assert from 'node:assert/strict';
import { legacyRoutePath } from '../src/lib/routing.ts';
import { shouldResetPageScroll } from '../src/lib/catalogRoutes.ts';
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
