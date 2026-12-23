import { describe, it, expect } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

type Cells = Record<string, number>;

/** Keys whose writes throw while listed. */
const broken = new Set<string>();

function setOp(key: string, from: number, to: number): Op {
  return {
    name: 'test:set',
    args: { key, from, to },
    coalesceKey: key,
    apply(a: Cells) {
      if (broken.has(key)) throw new Error(`cannot write ${key}`);
      a[key] = to;
    },
    invert: () => setOp(key, to, from),
  } as Op;
}

function open(options: Parameters<typeof createHistory>[1] = {}) {
  broken.clear();
  const cells: Cells = { a: 0, b: 0, c: 0 };
  return { cells, history: createHistory(cells, options) };
}

const depths = (h: ReturnType<typeof createHistory>) => [h.undoDepth(), h.redoDepth()];

describe('History — a step that throws', () => {
  it('undo leaves the entry on the undo stack and the state as it was', () => {
    const { cells, history } = open();
    history.applyOps([setOp('a', 0, 1), setOp('b', 0, 1), setOp('c', 0, 1)], 'all');

    // Undo inverts c, then b, then a: b fails after c was already inverted.
    broken.add('b');
    expect(() => history.undo()).toThrow('cannot write b');
    expect(cells).toEqual({ a: 1, b: 1, c: 1 });
    expect(depths(history)).toEqual([1, 0]);

    broken.clear();
    history.undo();
    expect(cells).toEqual({ a: 0, b: 0, c: 0 });
    history.redo();
    expect(cells).toEqual({ a: 1, b: 1, c: 1 });
  });

  it('redo leaves the entry on the redo stack and the state as it was', () => {
    const { cells, history } = open();
    history.applyOps([setOp('a', 0, 1), setOp('b', 0, 1), setOp('c', 0, 1)], 'all');
    history.undo();

    broken.add('b');
    expect(() => history.redo()).toThrow('cannot write b');
    expect(cells).toEqual({ a: 0, b: 0, c: 0 });
    expect(depths(history)).toEqual([0, 1]);

    broken.clear();
    history.redo();
    expect(cells).toEqual({ a: 1, b: 1, c: 1 });
    history.undo();
    expect(cells).toEqual({ a: 0, b: 0, c: 0 });
  });

  it('undo of a coalesced entry that throws restores the latest values', () => {
    let t = 0;
    const { cells, history } = open({ coalesceWindowMs: 500, now: () => t });
    history.applyOps([setOp('a', 0, 1), setOp('b', 0, 1)], 'drag');
    t += 10;
    history.applyOps([setOp('a', 1, 2), setOp('b', 1, 2)], 'drag');
    expect(history.undoDepth()).toBe(1);

    broken.add('a');
    expect(() => history.undo()).toThrow('cannot write a');
    expect(cells).toEqual({ a: 2, b: 2, c: 0 });
    expect(depths(history)).toEqual([1, 0]);

    broken.clear();
    history.undo();
    expect(cells).toEqual({ a: 0, b: 0, c: 0 });
    history.redo();
    expect(cells).toEqual({ a: 2, b: 2, c: 0 });
  });

  it('goto returns to where it started when a step on the way throws', () => {
    const { cells, history } = open();
    history.applyOps([setOp('a', 0, 1)], 'a');
    history.applyOps([setOp('b', 0, 1)], 'b');
    history.applyOps([setOp('c', 0, 1)], 'c');

    broken.add('a');
    expect(() => history.goto(0)).toThrow('cannot write a');
    expect(cells).toEqual({ a: 1, b: 1, c: 1 });
    expect(depths(history)).toEqual([3, 0]);

    broken.clear();
    history.goto(0);
    expect(cells).toEqual({ a: 0, b: 0, c: 0 });
    history.goto(3);
    expect(cells).toEqual({ a: 1, b: 1, c: 1 });
  });

  it('goto reports what it applied when the walk back throws too', () => {
    const { cells, history } = open();
    // Undoing b breaks c, so the walk back fails redoing c.
    const b: Op = {
      ...setOp('b', 0, 1),
      invert: () => ({ ...setOp('b', 1, 0), apply(a: Cells) { a.b = 0; broken.add('c'); } }) as Op,
    };
    history.applyOps([setOp('a', 0, 1)], 'a');
    history.applyOps([b], 'b');
    history.applyOps([setOp('c', 0, 1)], 'c');
    const steps: { kind: string; ids: number[]; applied: string[] }[] = [];
    history.observe((step) => steps.push({
      kind: step.kind,
      ids: step.entries.map((e) => e.id),
      applied: step.entries.flatMap((e) => e.applied.map((op) => {
        const { key, to } = op.args as { key: string; to: number };
        return `${key}=${to}`;
      })),
    }));

    broken.add('a');
    expect(() => history.goto(0)).toThrow('cannot write a');
    expect(cells).toEqual({ a: 1, b: 1, c: 0 });
    expect(depths(history)).toEqual([2, 1]);
    expect(steps).toEqual([{ kind: 'goto', ids: [3, 2, 2], applied: ['c=0', 'b=0', 'b=1'] }]);
  });

  it('unwinds past an op that throws something with no text', () => {
    const { cells, history } = open({ debug: { log: () => {}, warn: () => {} } });
    const mute: Op = {
      ...setOp('a', 0, 1),
      invert: () => ({ ...setOp('a', 1, 0), apply() { throw Object.create(null); } }) as Op,
    };
    broken.add('c');
    expect(() => history.applyOps([setOp('b', 0, 1), mute, setOp('c', 0, 1)], 'all')).toThrow('cannot write c');
    expect(cells.b).toBe(0);
  });

  it('applyOps records nothing and reverts the ops that ran before the throw', () => {
    const { cells, history } = open();
    broken.add('c');
    expect(() => history.applyOps([setOp('a', 0, 1), setOp('b', 0, 1), setOp('c', 0, 1)], 'all')).toThrow('cannot write c');
    expect(cells).toEqual({ a: 0, b: 0, c: 0 });
    expect(depths(history)).toEqual([0, 0]);
  });

  it('a failed undo does not move the selection or the selection an entry restores', () => {
    let selection: readonly string[] = ['before'];
    const { history } = open({
      selection: { get: () => selection, set: (ids) => { selection = ids; } },
    });
    history.applyOps([setOp('a', 0, 1)], 'a');
    selection = ['after'];
    history.undo();
    history.redo();
    expect(selection).toEqual(['after']);

    selection = ['elsewhere'];
    broken.add('a');
    expect(() => history.undo()).toThrow();
    expect(selection).toEqual(['elsewhere']);
    expect(history.entries().undo[0]!.selectionAfter).toEqual(['after']);
  });
});

it('reports a failed goto when its return replay skips the edit', () => {
  const { cells, history } = open();
  let returning = false;
  const before = setOp('a', 0, 1);
  const forward: Op = {
    ...setOp('b', 0, 1),
    apply() {
      if (returning) return 'noop';
      cells.b = 1;
      return undefined;
    },
    invert: () => ({
      ...setOp('b', 1, 0),
      apply() { cells.b = 0; returning = true; },
    }),
  };
  history.apply(before);
  history.apply(forward);
  const steps: { id: number; applied: number }[][] = [];
  history.observe((step) => steps.push(step.entries.map(({ id, applied }) => ({ id, applied: applied.length }))));
  broken.add('a');
  expect(() => history.goto(0)).toThrow('cannot write a');
  expect(history.undoDepth()).toBe(2);
  expect(cells.b).toBe(0);
  expect(steps).toEqual([[{ id: 2, applied: 1 }, { id: 2, applied: 0 }]]);
});
