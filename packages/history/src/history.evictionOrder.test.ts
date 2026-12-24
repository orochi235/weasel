import { expect, it } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

function write(name: string, set: (value: number) => void, before: number, after: number): Op {
  return { name, args: {}, apply: () => set(after), invert: () => write(name, set, after, before) };
}

it('publishes a push before an eviction callback can undo it', () => {
  const steps: string[] = [];
  const h = createHistory({}, { historyLimit: 1, onEvict: () => h.undo() });
  h.observe((step) => steps.push(step.kind));
  h.apply(write('value', () => {}, 0, 1));
  h.apply(write('value', () => {}, 1, 2));
  expect(steps).toEqual(['push', 'push', 'undo']);
});

it('keeps a branch visible to an eviction callback as its fork becomes the floor', () => {
  const snapshots: number[] = [];
  const h = createHistory({}, {
    branching: true, historyLimit: 2, onEvict: () => snapshots.push(h.serialize().branches?.length ?? 0),
  });
  h.apply(write('value', () => {}, 0, 1));
  h.apply(write('value', () => {}, 1, 2));
  h.undo();
  h.apply(write('value', () => {}, 1, 3));
  h.apply(write('value', () => {}, 3, 4));
  expect(snapshots).toEqual([1]);
});
