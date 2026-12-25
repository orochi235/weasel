import { describe, it, expect } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

function makeArrayAdapter(): { values: number[] } {
  return { values: [] };
}

function pushOp(value: number): Op {
  return {
    name: 'test:push',
    args: { value },
    apply(a: { values: number[] }) {
      a.values.push(value);
    },
    invert() {
      return {
        name: 'test:pop',
        args: { value },
        apply(a: { values: number[] }) {
          a.values.pop();
        },
        invert: () => pushOp(value),
      } as Op;
    },
  } as Op;
}

describe('History.recordEntry', () => {
  it('pushes an undo entry without applying the ops', () => {
    const adapter = makeArrayAdapter();
    const h = createHistory(adapter);
    const op = pushOp(1);
    op.apply(adapter);
    expect(adapter.values).toEqual([1]);
    h.recordEntry([op], 'manual');
    expect(adapter.values).toEqual([1]);
    expect(h.canUndo()).toBe(true);
  });

  it('undo rolls a recorded entry back and redo re-applies it', () => {
    const adapter = makeArrayAdapter();
    const h = createHistory(adapter);
    const op = pushOp(7);
    op.apply(adapter);
    h.recordEntry([op], 'manual');
    h.undo();
    expect(adapter.values).toEqual([]);
    expect(h.canRedo()).toBe(true);
    h.redo();
    expect(adapter.values).toEqual([7]);
  });
  it('folds an entry recorded under the key of the one on top, until a seal', () => {
    const adapter = makeArrayAdapter();
    const h = createHistory(adapter);
    for (const v of [1, 2, 3]) {
      const op = pushOp(v);
      op.apply(adapter);
      h.recordEntry([op], 'drag', { coalesceKey: 'k' });
    }
    expect(h.entries().undo).toHaveLength(1);
    expect(h.entries().undo[0]!.pushes).toBe(3);
    h.seal();
    const op = pushOp(4);
    op.apply(adapter);
    h.recordEntry([op], 'drag', { coalesceKey: 'k' });
    expect(h.entries().undo).toHaveLength(2);
    h.undo();
    h.undo();
    expect(adapter.values).toEqual([]);
    h.redo();
    expect(adapter.values).toEqual([1, 2, 3]);
  });

  it('keeps its own copy of the ops, so a caller can reuse the array', () => {
    const adapter = makeArrayAdapter();
    const h = createHistory(adapter);
    const buf: Op[] = [];
    adapter.values.push(1);
    buf.push(pushOp(1));
    h.recordEntry(buf, 'one');
    buf.length = 0;

    h.undo();
    expect(adapter.values).toEqual([]);
  });

  it('records the ops an op says it caused in its place', () => {
    const adapter = makeArrayAdapter();
    const h = createHistory(adapter);
    const decided: Op = { apply() { throw new Error('re-decided'); }, invert: () => decided, caused: () => [pushOp(7)] };
    adapter.values.push(7);
    h.recordEntry([decided], 'decided');

    h.undo();
    expect(adapter.values).toEqual([]);
    h.redo();
    expect(adapter.values).toEqual([7]);
  });
});

describe('History.recordEntry with coalesceByOpKeys', () => {
  interface Box { v: number }
  const setOp = (from: number, to: number, key: string | undefined = 'v'): Op => ({
    name: 'test:set', args: { from, to }, coalesceKey: key,
    apply(a: Box) { a.v = to; },
    invert: () => setOp(to, from, key),
  }) as Op;
  /** `op` applied to `box`, and the op. */
  const ran = (box: Box, op: Op): Op => (op.apply(box), op);

  function open(windowMs: number) {
    let t = 0;
    const box: Box = { v: 0 };
    const history = createHistory(box, { coalesceWindowMs: windowMs, now: () => t });
    return { box, history, tick: (ms: number) => { t += ms; } };
  }

  it('folds into the top entry as a push would, inside the window, and undo returns to before the first', () => {
    const { box, history, tick } = open(100);
    history.recordEntry([ran(box, setOp(0, 1))], 'set', { coalesceByOpKeys: true });
    tick(50);
    history.recordEntry([ran(box, setOp(1, 2))], 'set', { coalesceByOpKeys: true });
    history.applyOps([setOp(2, 3)], 'set');
    expect(history.undoDepth()).toBe(1);
    history.undo();
    expect(box.v).toBe(0);
  });

  it('pushes apart past the window, with no window, or when the keys differ', () => {
    for (const [windowMs, wait, key] of [[100, 150, 'v'], [0, 0, 'v'], [100, 0, undefined]] as const) {
      const { box, history, tick } = open(windowMs);
      history.recordEntry([ran(box, setOp(0, 1))], 'set', { coalesceByOpKeys: true });
      tick(wait);
      history.recordEntry([ran(box, setOp(1, 2, key))], 'set', { coalesceByOpKeys: true });
      expect(history.undoDepth()).toBe(2);
    }
  });
});
