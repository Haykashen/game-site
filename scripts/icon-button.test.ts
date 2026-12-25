import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IconButton } from '../src/components/ui/IconButton.tsx';
import { ToolbarAddButton } from '../src/components/ui/ToolbarAddButton.tsx';
import { QuantityControl } from '../src/components/collection/QuantityControl.tsx';

test('ordinary icon actions do not submit forms; submit actions remain explicit', () => {
  const normal = renderToStaticMarkup(createElement(IconButton, { label: 'Действие', children: '+' }));
  assert.match(normal, /type="button"/);
  assert.match(normal, /aria-label="Действие"/);
  const submit = renderToStaticMarkup(createElement(IconButton, {
    label: 'Отправить сообщение', type: 'submit', disabled: true, variant: 'brand', children: '+',
  }));
  assert.match(submit, /type="submit"/);
  assert.match(submit, /disabled=""/);
  assert.match(submit, /data-variant="brand"/);
});

test('pressed and expanded states and positioning styles survive the shared component', () => {
  const html = renderToStaticMarkup(createElement(IconButton, {
    label: 'Мои объявления', 'aria-pressed': true, 'aria-expanded': true,
    'aria-controls': 'filters', size: 'lg', style: { position: 'absolute' }, children: '+',
  }));
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /aria-expanded="true"/);
  assert.match(html, /aria-controls="filters"/);
  assert.match(html, /position:absolute/);
  assert.match(html, /data-size="lg"/);
});

test('standalone add action retains its visible text and quantity bounds remain disabled', () => {
  const action = renderToStaticMarkup(createElement(ToolbarAddButton, {
    label: 'Добавить игру', icon: '+', onClick() {},
  }));
  assert.match(action, /Добавить игру<\/button>/);
  const quantity = renderToStaticMarkup(createElement(QuantityControl, { quantity: 1, onChange() {} }));
  assert.match(quantity, /<button[^>]*disabled=""[^>]*aria-label="Уменьшить количество"/);
  assert.doesNotMatch(quantity, /<button[^>]*disabled=""[^>]*aria-label="Увеличить количество"/);
});

test('labelled buttons preserve visible text and safe form defaults', async () => {
  const { Button } = await import('../src/components/ui/Button.tsx');
  const normal = renderToStaticMarkup(createElement(Button, {variant: 'brand', size: 'sm'}, 'Приобретено'));
  assert.match(normal, /type="button"/);
  assert.match(normal, /ui-button text-button/);
  assert.match(normal, /Приобретено<\/button>/);
  const submit = renderToStaticMarkup(createElement(Button, {type: 'submit', disabled: true}, 'Сохранить'));
  assert.match(submit, /type="submit"/);
  assert.match(submit, /disabled=""/);
});
