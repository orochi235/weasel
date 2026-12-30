import { expect, it } from 'vitest';
import { createSnapOutcomeStore } from './outcomeStore';
import type { SnapMark } from './types';

it('can end a writer from its first notification', () => {
  const store = createSnapOutcomeStore();
  const writer = store.writer();
  const seen: boolean[] = [];
  store.subscribe(() => {
    seen.push(store.held());
    if (store.held()) writer.end();
  });
  writer.write([], true);
  expect(seen).toEqual([true, false]);
  expect(store.held()).toBe(false);
});

it('can replace a writer’s first outcome without leaving a second claim', () => {
  const store = createSnapOutcomeStore();
  const marks: SnapMark[] = [{ kind: 'point', at: { x: 1, y: 2 }, glyph: 'anchor' }];
  store.writer().write(marks, false);
  const writer = store.writer();
  store.subscribe(() => {
    if (store.held()) writer.write([], false);
  });
  writer.write([], true);
  expect(store.get()).toEqual([]);
  writer.end();
  expect(store.get()).toBe(marks);
});
