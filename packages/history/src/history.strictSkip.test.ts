import { expect, it } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

function write(name: string, set: (value: number) => void, before: number, after: number): Op {
  return { name, args: {}, apply: () => set(after), invert: () => write(name, set, after, before) };
}

it('only reports rebuilt replay skips in best-effort recovery', () => {
  for (const recovery of ['strict', 'best-effort'] as const) {
    const h = createHistory({});
    h.apply(write('value', () => {}, 0, 1));
    const skipped: string[] = [];
    h.restore(h.serialize(), {
      recovery,
      rebuildOp: (name, args, context) => write(name, () => context.skipped(name, args, 'missing'), 0, 1),
      onSkip: (issue) => skipped.push(issue.name),
    });
    h.undo();
    expect(skipped).toEqual(recovery === 'best-effort' ? ['value'] : []);
  }
});
