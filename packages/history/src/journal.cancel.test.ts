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

describe('Journal.cancel over edits a journal inside it interleaved with its own', () => {
  interface Cells { x: number; y: number }
  const set = (key: keyof Cells, from: number, to: number): Op =>
    ({ apply(a: Cells) { a[key] = to; }, invert: () => set(key, to, from) });
  const open = () => {
    const cells: Cells = { x: 0, y: 0 };
    const h = createHistory(cells);
    return { cells, h, outer: h.beginJournal({ label: 'outer' }) };
  };

  it('takes back a journal that edited on both sides of its own edit', () => {
    const { cells, h, outer } = open();
    const child = outer.beginJournal({ label: 'child' });
    child.applyOps([set('x', 0, 1)], '1');
    child.suspend();
    outer.applyOps([set('x', 1, 2)], '2');
    h.resumeJournal(child);
    child.applyOps([set('x', 2, 3)], '3');

    outer.cancel();
    expect(cells.x).toBe(0);
  });

  it('takes back an edit it had undone before retiring its redo', () => {
    const { cells, outer } = open();
    outer.applyOps([set('x', 0, 1)], '1');
    const child = outer.beginJournal({ label: 'child' });
    child.applyOps([set('x', 1, 2)], '2');
    child.suspend();
    outer.undo();
    outer.applyOps([set('y', 0, 1)], 'y');

    outer.cancel();
    expect(cells).toEqual({ x: 0, y: 0 });
  });

  it('reads no edit in a dropped redo', () => {
    const { cells, h, outer } = open();
    const a = outer.beginJournal({ label: 'a' });
    a.applyOps([set('x', 0, 1)], '1');
    a.applyOps([set('y', 0, 1)], 'y');
    a.undo();
    a.suspend();
    const b = outer.beginJournal({ label: 'b' });
    b.applyOps([set('x', 1, 2)], '2');
    b.suspend();
    h.resumeJournal(a);
    a.dropRedo();
    a.suspend();

    outer.cancel();
    expect(cells.x).toBe(0);
  });

  it('tells listeners only once every journal has closed, none of them made active on the way', () => {
    const { cells, h, outer } = open();
    const a = outer.beginJournal({ label: 'a' });
    a.applyOps([set('x', 0, 1)], 'x');
    a.suspend();
    const b = outer.beginJournal({ label: 'b' });
    b.applyOps([set('y', 0, 1)], 'y');
    b.suspend();
    h.resumeJournal(a);
    const heard: unknown[] = [];
    for (const j of [a, b, outer]) j.subscribe(() => heard.push([a, b, outer].map((o) => o.isActive()), h.activeJournal?.(), { ...cells }));

    outer.cancel();
    const closed = [[false, false, false], null, { x: 0, y: 0 }];
    expect(heard).toEqual([...closed, ...closed, ...closed]);
  });

  it('restores the selection it opened its first entry under', () => {
    let ids: readonly string[] = ['start'];
    const h = createHistory({ x: 0, y: 0 }, { selection: { get: () => ids, set: (next) => { ids = next; } } });
    const outer = h.beginJournal({ label: 'outer' });
    outer.applyOps([set('x', 0, 1)], 'x');
    ids = ['moved'];
    const child = outer.beginJournal({ label: 'child' });
    child.applyOps([set('y', 0, 1)], 'y');
    outer.cancel();
    expect(ids).toEqual(['start']);
  });
});

describe('Journal.cancel and the selection', () => {
  interface Cells { x: number; y: number }
  const set = (key: keyof Cells, from: number, to: number): Op => ({
    apply(a: Cells) { a[key] = to; }, invert: () => set(key, to, from),
  });
  function open() {
    let ids: readonly string[] = ['A'];
    const cells: Cells = { x: 0, y: 0 };
    const h = createHistory(cells, { selection: { get: () => ids, set: (next) => { ids = next; } } });
    return { cells, h, select: (next: string[]) => { ids = next; }, selected: () => ids };
  }

  it('restores the selection it opened under after its first edit was undone', () => {
    const { cells, h, select, selected } = open();
    const j = h.beginJournal({ label: 'j' });
    j.applyOps([set('x', 0, 1)], 'x');
    j.undo();
    select(['B']);
    j.applyOps([set('y', 0, 1)], 'y');
    j.cancel();
    expect([cells, selected()]).toEqual([{ x: 0, y: 0 }, ['A']]);
  });

  it('restores it when a suspended child wrote first', () => {
    const { cells, h, select, selected } = open();
    const outer = h.beginJournal({ label: 'outer' });
    const child = outer.beginJournal({ label: 'child' });
    child.applyOps([set('x', 0, 1)], 'x');
    child.suspend();
    select(['B']);
    outer.applyOps([set('y', 0, 1)], 'y');
    outer.cancel();
    expect([cells, selected()]).toEqual([{ x: 0, y: 0 }, ['A']]);
  });

  it('leaves the selection alone when there is nothing to take back', () => {
    const { h, select, selected } = open();
    const j = h.beginJournal({ label: 'j' });
    select(['B']);
    j.cancel();
    expect(selected()).toEqual(['B']);
  });
});

describe('Journal.cancel as its observers hear it', () => {
  interface Cell { x: number }
  const set = (from: number, to: number): Op => ({ apply(a: Cell) { a.x = to; }, invert: () => set(to, from) });

  it('replays to where it ends when a child and the outer journal wrote in turn', () => {
    const cell: Cell = { x: 0 };
    const copy: Cell = { x: 0 };
    const h = createHistory(cell);
    const outer = h.beginJournal({ label: 'outer' });
    const child = outer.beginJournal({ label: 'child' });
    const heard: string[] = [];
    for (const [name, j] of [['outer', outer], ['child', child]] as const) {
      j.observe((step) => {
        heard.push(`${name} ${step.kind}`);
        for (const e of step.entries) for (const op of e.applied) op.apply(copy);
      });
    }
    child.applyOps([set(0, 1)], 'x1');
    child.suspend();
    outer.applyOps([set(1, 2)], 'x2');
    expect(copy.x).toBe(2);

    outer.cancel();
    expect([cell.x, copy.x]).toEqual([0, 0]);
    expect(heard.slice(2)).toEqual(['outer goto', 'child goto']);
  });

  it('tells each journal a step per stretch of its writes taken back', () => {
    const cell: Cell = { x: 0 };
    const copy: Cell = { x: 0 };
    const h = createHistory(cell);
    const outer = h.beginJournal({ label: 'outer' });
    const child = outer.beginJournal({ label: 'child' });
    const heard: string[] = [];
    for (const [name, j] of [['outer', outer], ['child', child]] as const) {
      j.observe((step) => {
        if (step.kind === 'goto') heard.push(name);
        for (const e of step.entries) for (const op of e.applied) op.apply(copy);
      });
    }
    child.applyOps([set(0, 1)], 'x1');
    child.suspend();
    outer.applyOps([set(1, 2)], 'x2');
    outer.resumeJournal(child);
    child.applyOps([set(2, 3)], 'x3');

    outer.cancel();
    expect([cell.x, copy.x]).toEqual([0, 0]);
    expect(heard).toEqual(['child', 'outer', 'child']);
  });

  it('names a committed child\'s writes by the entry its commit pushed', () => {
    const cell: Cell = { x: 0 };
    const outer = createHistory(cell).beginJournal({ label: 'outer' });
    const heard: number[][] = [];
    outer.observe((step) => heard.push([...step.entries.map((e) => e.id)]));
    outer.applyOps([set(0, 1)], 'x1');
    const child = outer.beginJournal({ label: 'child' });
    const inner = child.beginJournal({ label: 'inner' });
    inner.applyOps([set(1, 2)], 'x2');
    inner.commit();
    child.commit();
    outer.cancel();
    expect(cell.x).toBe(0);
    expect(heard).toEqual([[1], [2], [2, 1]]);
  });
});
