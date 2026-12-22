import { expect, it } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

function write(name: string, set: (value: number) => void, before: number, after: number): Op {
  return { name, args: {}, apply: () => set(after), invert: () => write(name, set, after, before) };
}

it('publishes a floor-only clear', () => {
  const h = createHistory({}, { historyLimit: 0 });
  h.apply(write('value', () => {}, 0, 1));
  expect(h.serialize().floor).toBe(1);
  const steps: string[] = [];
  h.observe((step) => steps.push(step.kind));
  h.clear();
  expect(steps).toEqual(['clear']);
});
