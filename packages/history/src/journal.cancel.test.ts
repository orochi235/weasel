import { describe, it, expect } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

function pushOp(value: number): Op {
  return {
    name: 'test:push',
    args: { value },
    apply(a: { values: number[] }) { a.values.push(value); },
    invert(): Op {
      return {
        name: 'test:pop',
        args: { value },
        apply(a: { values: number[] }) { a.values.pop(); },
        invert: () => pushOp(value),
      } as Op;
    },
  } as Op;
}

interface Box { x: string }

function setX(from: string, to: string): Op {
  return { apply(a: Box) { a.x = to; }, invert: () => setX(to, from) };
}

describe('Journal.cancel', () => {
  it('rolls the scene back via inverses and pushes nothing to parent', () => {
    const adapter = { values: [10] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });

    j.applyOps([pushOp(1)], 'a');
    j.applyOps([pushOp(2)], 'b');
    expect(adapter.values).toEqual([10, 1, 2]);

    j.cancel();

    expect(adapter.values).toEqual([10]);
    expect(parent.entries().undo.length).toBe(0);
  });

  it('closes the journal; further calls throw', () => {
    const adapter = { values: [] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });

    j.applyOps([pushOp(1)], 'a');
    j.cancel();

    expect(j.isActive()).toBe(false);
    expect(() => j.commit('after')).toThrow();
  });

  it('cancel on an empty journal is a no-op', () => {
    const adapter = { values: [5] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });

    j.cancel();
    expect(adapter.values).toEqual([5]);
    expect(parent.entries().undo.length).toBe(0);
  });

  it('throws when cancelling a suspended journal', () => {
    const adapter = { values: [] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });
    j.suspend();
    expect(() => j.cancel()).toThrow();
  });

  it('unwinds the journals inside it latest edit first, not in the order they opened', () => {
    const setX = (from: number, to: number): Op => ({
      name: 'test:setX',
      args: { from, to },
      apply(a: { x: number }) { a.x = to; },
      invert: () => setX(to, from),
    } as Op);
    const adapter = { x: 0 };
    const h = createHistory(adapter);
    const j = h.beginJournal({ label: 'outer' });
    const first = j.beginJournal({ label: 'first' });
    first.suspend();
    const second = j.beginJournal({ label: 'second' });
    second.applyOps([setX(0, 2)], 'two');
    second.suspend();
    h.resumeJournal(first);
    first.applyOps([setX(2, 3)], 'three');

    j.cancel();
    expect(adapter.x).toBe(0);
  });

  it('unwinds its own edits and a suspended journal inside it in the order they were made', () => {
    const box: Box = { x: '0' };
    const outer = createHistory(box).beginJournal({ label: 'outer' });
    const child = outer.beginJournal({ label: 'child' });
    child.applyOps([setX('0', 'a')], 'a');
    child.suspend();
    outer.applyOps([setX('a', 'b')], 'b');

    outer.cancel();
    expect(box.x).toBe('0');
  });

  it('redoes its own undone edits back to a suspended journal\'s last edit before cancelling it', () => {
    const box: Box = { x: '0' };
    const outer = createHistory(box).beginJournal({ label: 'outer' });
    outer.applyOps([setX('0', 'a')], 'a');
    const child = outer.beginJournal({ label: 'child' });
    child.applyOps([setX('a', 'b')], 'b');
    child.suspend();
    outer.undo();
    expect(box.x).toBe('0');

    outer.cancel();
    expect(box.x).toBe('0');
  });
});

describe('Journal.cancel after undoing past a suspended journal\'s edit and editing again', () => {
  interface Pair { x: number; y: number }
  const addY = (n: number): Op => ({ apply(a: Pair) { a.y += n; }, invert: () => addY(-n) });
  const addX = (n: number): Op => ({ apply(a: Pair) { a.x += n; }, invert: () => addX(-n) });
  const scaleX = (k: number): Op => ({ apply(a: Pair) { a.x *= k; }, invert: () => scaleX(1 / k) });

  it('undoes the later edit before cancelling the suspended journal', () => {
    const pair: Pair = { x: 1, y: 0 };
    const outer = createHistory(pair).beginJournal({ label: 'outer' });
    for (const n of [1, 2, 3]) outer.applyOps([addY(n)], `y+${n}`);
    const child = outer.beginJournal({ label: 'child' });
    child.applyOps([scaleX(10)], 'x*10');
    child.suspend();
    outer.undo();
    outer.undo();
    outer.applyOps([addX(5)], 'x+5');

    outer.cancel();
    expect(pair).toEqual({ x: 1, y: 0 });
  });
});

describe('Journal.cancel with a journal opened two deep', () => {
  it('counts a grandchild\'s edit as its parent journal\'s latest', () => {
    const box: Box = { x: 'a' };
    const h = createHistory(box);
    const e = h.beginJournal({ label: 'e' });
    const c = e.beginJournal({ label: 'c' });
    const g = c.beginJournal({ label: 'g' });
    g.suspend();
    c.suspend();
    e.applyOps([setX('a', 'b')], 'e edit');
    h.resumeJournal(c);
    h.resumeJournal(g);
    g.applyOps([setX('b', 'c')], 'g edit');
    e.cancel();
    expect(box.x).toBe('a');
  });
});
