import { describe, expect, it } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

type Cells = Record<string, number>;
const broken = new Set<string>();

/** Adds `by`: unlike a set, applying it twice is not applying it once. */
function bumpOp(key: string, by: number): Op {
  return {
    name: 'test:bump',
    args: { key, by },
    apply(a: Cells) {
      if (broken.has(key)) throw new Error(`cannot write ${key}`);
      a[key]! += by;
    },
    invert: () => bumpOp(key, -by),
  } as Op;
}

describe('Journal.commit — undoing the committed entry throws partway', () => {
  it('leaves the state as it was', () => {
    broken.clear();
    const cells: Cells = { a: 0, b: 0 };
    const parent = createHistory(cells);
    const j = parent.beginJournal({ label: 'session' });
    j.applyOps([bumpOp('a', 1)], 'a');
    j.applyOps([bumpOp('b', 1)], 'b');
    j.commit('session');

    // Undo inverts b, then a: a fails after b was already inverted.
    broken.add('a');
    expect(() => parent.undo()).toThrow('cannot write a');
    expect(cells).toEqual({ a: 1, b: 1 });

    broken.clear();
    parent.undo();
    expect(cells).toEqual({ a: 0, b: 0 });
    parent.redo();
    expect(cells).toEqual({ a: 1, b: 1 });
  });
});

describe('Journal.commit — the clock throws', () => {
  for (const nested of [false, true]) {
    it(`leaves the journal open with its entries, so it can be tried again${nested ? ', inside another' : ''}`, () => {
      broken.clear();
      const cells: Cells = { a: 0 };
      let down = false;
      const now = (): number => {
        if (down) throw new Error('no clock');
        return 0;
      };
      const parent = createHistory(cells, { now });
      const outer = parent.beginJournal({ label: 'outer' });
      const j = nested ? outer.beginJournal({ label: 'inside' }) : outer;
      j.applyOps([bumpOp('a', 1)], 'one');
      j.applyOps([bumpOp('a', 2)], 'two');
      j.undo();
      down = true;
      expect(() => j.commit()).toThrow('no clock');
      down = false;
      expect(j.isActive()).toBe(true);
      expect([j.entries().undo.length, j.entries().redo.length]).toEqual([1, 1]);
      j.redo();
      j.commit();
      if (nested) outer.commit();
      expect(cells.a).toBe(3);
      expect(parent.undoDepth()).toBe(1);
      parent.undo();
      expect(cells.a).toBe(0);
    });
  }

  it('lets an edit whose recording threw be recorded again, once', () => {
    broken.clear();
    const cells: Cells = { a: 1 };
    let down = true;
    const parent = createHistory(cells, { now: () => { if (down) throw new Error('no clock'); return 0; } });
    const j = parent.beginJournal({ label: 'session' });
    expect(() => j.recordEntry([bumpOp('a', 1)], 'one')).toThrow('no clock');
    down = false;
    j.recordEntry([bumpOp('a', 1)], 'one');
    j.cancel();
    expect(cells.a).toBe(0);
  });
});
