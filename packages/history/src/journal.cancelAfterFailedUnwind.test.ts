/** A step or a push that throws and cannot be put back leaves writes behind; a journal's cancel still takes them back. */
import { describe, expect, it } from 'vitest';
import { createHistory, type HistoryStep } from './history';
import type { Op } from './op';

interface Stack { values: number[] }
/** `push:n` or `pop:n` listed here throws. */
const broken = new Set<string>();

function pushOp(value: number): Op {
  return {
    apply(a: Stack) {
      if (broken.has(`push:${value}`)) throw new Error(`cannot push ${value}`);
      a.values.push(value);
    },
    invert: (): Op => ({
      apply(a: Stack) {
        if (broken.has(`pop:${value}`)) throw new Error(`cannot pop ${value}`);
        a.values.pop();
      },
      invert: () => pushOp(value),
    }),
  };
}

describe('Journal.cancel after a failed unwind', () => {
  it('takes back what an undo left when putting it back threw', () => {
    broken.clear();
    const adapter: Stack = { values: [10] };
    const j = createHistory(adapter).beginJournal({ label: 'session' });
    j.applyOps([pushOp(1), pushOp(2)], 'both');
    broken.add('pop:1');
    broken.add('push:2');
    expect(() => j.undo()).toThrow('cannot pop 1');
    expect(adapter.values).toEqual([10, 1]);
    broken.clear();
    j.cancel();
    expect(adapter.values).toEqual([10]);
  });

  it('takes back what a push left when putting it back threw', () => {
    broken.clear();
    const adapter: Stack = { values: [10] };
    const j = createHistory(adapter).beginJournal({ label: 'session' });
    broken.add('push:3');
    broken.add('pop:1');
    expect(() => j.applyOps([pushOp(1), pushOp(2), pushOp(3)], 'three')).toThrow('cannot push 3');
    expect(adapter.values).toEqual([10, 1]);
    broken.clear();
    const heard: HistoryStep[] = [];
    j.observe((step) => heard.push(step));
    const copy: Stack = { values: [...adapter.values] };
    j.cancel();
    expect(adapter.values).toEqual([10]);
    // No entry was made of it, so the step itself says what the cancel applied.
    expect(heard.map((step) => [step.kind, step.entries.length])).toEqual([['goto', 0]]);
    for (const op of heard[0]!.applied!) op.apply(copy);
    expect(copy.values).toEqual([10]);
  });
});
