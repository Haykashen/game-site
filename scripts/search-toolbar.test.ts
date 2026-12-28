import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SearchToolbar } from '../src/components/SearchToolbar.tsx';
import { HeaderToolbarDisplayContext } from '../src/context/HeaderToolbarContext.tsx';
import { ToolbarAddButton } from '../src/components/ui/ToolbarAddButton.tsx';

const search = {
  idPrefix: 'test', ariaLabel: 'Поиск', searchPlaceholder: 'Найти игру',
  query: '', filterValues: {}, fields: [], resultCountLabel: '3 игры',
  onQueryChange() {}, onFilterChange() {}, onReset() {},
};

test('search and add action remain available without a filter toggle', () => {
  const html = renderToStaticMarkup(createElement(SearchToolbar, {
    ...search,
    actions: createElement(ToolbarAddButton, { label: 'Добавить игру', icon: '+', onClick() {} }),
  }));
  assert.match(html, /type="search"/);
  assert.match(html, /Добавить игру<\/button>/);
  assert.doesNotMatch(html, /aria-label="Показать фильтры"/);
});

test('filter visibility can be disabled independently of configured filter fields', () => {
  const props = {
    ...search, filterValues: { platform: '' },
    fields: [{ key: 'platform', id: 'platform', label: 'Платформа', placeholder: 'Все', options: [] }],
  };
  const visible = renderToStaticMarkup(createElement(SearchToolbar, props));
  assert.match(visible, /aria-label="Показать фильтры"/);
  const hidden = renderToStaticMarkup(createElement(SearchToolbar, { ...props, showFilters: false }));
  assert.doesNotMatch(hidden, /aria-label="Показать фильтры"/);
  assert.match(hidden, /type="search"/);
});

test('header add action uses a short visible label while keeping its accessible name', () => {
  const html = renderToStaticMarkup(createElement(HeaderToolbarDisplayContext.Provider, {
    value: true,
    children: createElement(ToolbarAddButton, { label: 'Создать новость', icon: '+', onClick() {} }),
  }));
  assert.match(html, /aria-label="Создать новость"/);
  assert.match(html, /Добавить<\/button>/);
});
