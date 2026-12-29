import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {SessionCache} from '../src/lib/sessionCache.ts';
import {browseContextKey} from '../src/lib/browseContext.ts';
import {CatalogPager} from '../src/lib/catalogPager.ts';
import {CommunityFeedPager} from '../src/lib/communityFeedPager.ts';
import {Input, Select, Textarea} from '../src/components/ui/FormControl.tsx';
import {FormField} from '../src/components/ui/FormField.tsx';
import {ErrorMessage, EmptyState} from '../src/components/ui/Feedback.tsx';
import type {CommunityFeedPage, GameWithStatsDto, Paginated} from '@discvault/shared';

test('browse keys preserve filters, tabs and ownership but ignore only the matching page drawers', () => {
  assert.equal(browseContextKey('/games', '?q=Halo&platform=ps5&game=id'), '/games?platform=ps5&q=Halo');
  assert.equal(browseContextKey('/collection/edition', '?tab=wishlist&q=Halo&edit=1'), '/collection?q=Halo&tab=wishlist');
  assert.equal(browseContextKey('/listings/sales', '?mine=1&gameFilter=halo&item=id'), '/listings/sales?gameFilter=halo&mine=1');
  assert.equal(browseContextKey('/discussions', '?game=halo&authorId=author&item=thread'), '/discussions?authorId=author&game=halo');
  assert.equal(browseContextKey('/feed', '?type=showcase&post=id'), '/feed?type=showcase');
});

test('bounded session caches evict oldest entries and reject late writes from a previous identity', () => {
  const cache = new SessionCache<number>(2);
  cache.get('owner:admin', 'a');
  cache.set('owner:admin', 'a', 1); cache.set('owner:admin', 'b', 2);
  assert.equal(cache.get('owner:admin', 'a'), 1);
  cache.set('owner:admin', 'c', 3);
  assert.equal(cache.get('owner:admin', 'b'), undefined);
  assert.equal(cache.get('owner:user', 'a'), undefined);
  cache.set('owner:admin', 'late', 4);
  assert.equal(cache.get('owner:user', 'late'), undefined);
  cache.set('owner:user', 'private', 5);
  assert.equal(cache.get('guest', 'private'), undefined);
  assert.equal(cache.get('owner:user', 'private'), undefined);
});

const page = (number: number, id: string, hasMore: boolean): Paginated<GameWithStatsDto> => ({
  page: number, items: [{id} as GameWithStatsDto], total: 2, pageSize: 1, hasMore,
});
test('catalog refresh retains every displayed page until success, retains cards on failure and retries refresh', async () => {
  let version = 0;
  let release!: () => void;
  const calls: number[] = [];
  const pager = new CatalogPager(async number => {
    calls.push(number);
    if (version === 1 && number === 1) await new Promise<void>(resolve => {release = resolve;});
    if (version === 2) throw Error('offline');
    return page(number, `${version}:${number}`, number === 1);
  });
  await pager.loadNext(); await pager.loadNext();
  version = 1;
  const refresh = pager.refresh();
  assert.deepEqual(pager.getSnapshot().items.map(item => item.id), ['0:1','0:2']);
  release(); await refresh;
  assert.deepEqual(pager.getSnapshot().items.map(item => item.id), ['1:1','1:2']);
  version = 2; await pager.refresh();
  assert.equal(pager.getSnapshot().error, 'offline');
  assert.deepEqual(pager.getSnapshot().items.map(item => item.id), ['1:1','1:2']);
  version = 3; await pager.loadNext();
  assert.deepEqual(pager.getSnapshot().items.map(item => item.id), ['3:1','3:2']);
  assert.deepEqual(calls, [1,2,1,2,1,1,2]);
});

test('catalog snapshots reopen at the loaded page and aborted refresh cannot replace them', async () => {
  const first = new CatalogPager(async number => page(number, `game:${number}`, number === 1));
  await first.loadNext(); await first.loadNext();
  let release!: (value: Paginated<GameWithStatsDto>) => void;
  const restored = new CatalogPager(() => new Promise(resolve => {release = resolve;}), first.getSnapshot());
  const pending = restored.refresh(); restored.dispose();
  release(page(1, 'obsolete', false)); await pending;
  assert.equal(restored.getSnapshot().page, 2);
  assert.deepEqual(restored.getSnapshot().items.map(item => item.id), ['game:1','game:2']);
});

test('failed feed refresh retains displayed posts and retries the first page', async () => {
  let fail = false, calls = 0;
  const pager = new CommunityFeedPager(async cursor => {
    calls++; assert.equal(cursor, null);
    if (fail) throw Error('offline');
    return {items: [{kind:'news', id:'post', post:{}}], nextCursor:null} as CommunityFeedPage;
  });
  await pager.ensure(); fail = true; await pager.refresh();
  assert.equal(pager.getSnapshot().items.length, 1);
  assert.equal(pager.getSnapshot().error, 'offline');
  fail = false; await pager.loadNext(true);
  assert.equal(pager.getSnapshot().error, null); assert.equal(calls, 3);
});

test('shared fields retain native semantics and associate validation with the control', () => {
  const html = renderToStaticMarkup(createElement(FormField, {id:'name', label:'Название', hint:'Подсказка', error:'Обязательное поле',
    children:createElement(Input, {id:'name', required:true, 'aria-describedby':'existing'})}));
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /aria-describedby="existing name-hint name-error"/);
  assert.match(html, /id="name-error"/);
  assert.match(html, /role="alert"/);
  assert.match(renderToStaticMarkup(createElement(Select, {disabled:true, 'aria-label':'Регион'})), /disabled=""/);
  assert.match(renderToStaticMarkup(createElement(Textarea, {rows:5, maxLength:100})), /rows="5"/);
  assert.match(renderToStaticMarkup(createElement(ErrorMessage, {onRetry:()=>{}, children:'Ошибка'})), /Повторить/);
  assert.match(renderToStaticMarkup(createElement(EmptyState, {title:'Нет результатов', description:'Измените запрос', action:createElement('button', null, 'Сбросить')})), /Сбросить/);
});
