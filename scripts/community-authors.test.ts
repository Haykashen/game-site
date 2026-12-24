import assert from 'node:assert/strict';
import test from 'node:test';
import { communityAuthorOptions } from '../src/lib/communityAuthors.ts';

test('authors are deduplicated by account ID, never by display name', () => {
  const options = communityAuthorOptions([
    { authorId: 'one', author: 'Коллекционер' },
    { authorId: 'two', author: 'Коллекционер' },
    { authorId: 'one', author: 'Коллекционер' },
  ]);
  assert.deepEqual(options, [
    { value: 'one', label: 'Коллекционер' },
    { value: 'two', label: 'Коллекционер' },
  ]);
});

test('author list uses current publication data and skips missing identities', () => {
  assert.deepEqual(communityAuthorOptions([
    { author: 'Legacy demo' },
    { authorId: 'b', author: 'Борис' },
    { authorId: 'a', author: 'Анна' },
    { authorId: 'b', author: 'Виктор' },
  ]), [
    { value: 'a', label: 'Анна' },
    { value: 'b', label: 'Виктор' },
  ]);
  assert.deepEqual(communityAuthorOptions([]), []);
});
