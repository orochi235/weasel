import { describe, it, expect } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

interface Box { x: number }

const setX = (to: number): Op => ({ apply(a: Box) { a.x = to; }, invert: () => setX(0) });
const unundoable = (to: number): Op => ({
  apply(a: Box) { a.x = to; },
  invert: () => ({ apply() { throw new Error('cannot undo'); }, invert: () => unundoable(to) }),
});

describe('Journal.cancel when an op throws', () => {
  it('leaves a suspended journal inside it suspended, and itself active', () => {
    const box: Box = { x: 0 };
    const h = createHistory(box);
    const outer = h.beginJournal({ label: 'outer' });
    const child = outer.beginJournal({ label: 'child' });
    child.applyOps([unundoable(1)], 'stuck');
    child.suspend();

    expect(() => outer.cancel()).toThrow(/cannot undo/);
    expect(child.isActive()).toBe(false);
    expect(h.activeJournal?.()).toBe(outer);
    expect(box.x).toBe(1);
    outer.applyOps([setX(2)], 'over');
    expect(box.x).toBe(2);
    h.resumeJournal(child);
    expect(h.activeJournal?.()).toBe(child);
  });

  it('makes again the edits it took back from two suspended journals', () => {
    const box: Box = { x: 0 };
    let stuck = true;
    const once = (to: number): Op => ({
      apply(a: Box) { a.x = to; },
      invert: () => ({ apply(a: Box) { if (stuck) throw new Error('cannot undo'); a.x = to - 1; }, invert: () => once(to) }),
    });
    const step = (from: number, to: number): Op => ({ apply(a: Box) { a.x = to; }, invert: () => step(to, from) });
    const h = createHistory(box);
    const outer = h.beginJournal({ label: 'outer' });
    const a = outer.beginJournal({ label: 'a' });
    a.applyOps([once(1)], 'one');
    a.suspend();
    const b = outer.beginJournal({ label: 'b' });
    b.applyOps([step(1, 2)], 'two');
    b.suspend();
    outer.applyOps([step(2, 3)], 'three');

    expect(() => outer.cancel()).toThrow(/cannot undo/);
    expect(box.x).toBe(3);
    expect([a.isActive(), b.isActive(), outer.isActive()]).toEqual([false, false, true]);
    expect([a, b, outer].map((j) => j.entries().undo.length)).toEqual([1, 1, 1]);

    stuck = false;
    outer.cancel();
    expect(box.x).toBe(0);
    expect(h.activeJournal?.()).toBeNull();
  });
});

describe('a failed cancel puts back only what it changed', () => {
  interface Cells { x: number; y: number }
  /** Sets `key` to `to`, reporting a no-op when it already holds it. */
  const set = (key: keyof Cells, from: number, to: number): Op => ({
    apply(a: Cells) { if (a[key] === to) return 'noop'; a[key] = to; return undefined; },
    invert: () => set(key, to, from),
  });
  let stuck = true;
  const stuckOp: Op = { apply() {}, invert: () => ({ apply() { if (stuck) throw new Error('cannot undo'); }, invert: () => stuckOp }) };

  it('leaves a value the host set back outside the history', () => {
    stuck = true;
    const cells: Cells = { x: 0, y: 0 };
    const j = createHistory(cells).beginJournal({ label: 'j' });
    j.applyOps([stuckOp], 'stuck');
    j.applyOps([set('x', 0, 1)], 'x1');
    cells.x = 0;
    expect(() => j.cancel()).toThrow(/cannot undo/);
    expect(cells).toEqual({ x: 0, y: 0 });
  });

  it('does the same for a session discard', () => {
    stuck = true;
    const cells: Cells = { x: 0, y: 0 };
    const h = createHistory(cells);
    const session = h.beginSession();
    h.applyOps([stuckOp], 'stuck');
    h.applyOps([set('x', 0, 1)], 'x1');
    cells.x = 0;
    expect(() => session.discard()).toThrow(/cannot undo/);
    expect(cells).toEqual({ x: 0, y: 0 });
  });

  it('makes again the op that moved in a write whose other op found nothing to take back', () => {
    stuck = true;
    const cells: Cells = { x: 0, y: 0 };
    const j = createHistory(cells).beginJournal({ label: 'j' });
    j.applyOps([stuckOp], 'stuck');
    j.applyOps([set('x', 0, 1), set('y', 0, 1)], 'both');
    cells.x = 0;
    expect(() => j.cancel()).toThrow(/cannot undo/);
    expect(cells).toEqual({ x: 0, y: 1 });
  });

  it('ends where it began after taking back a coalesced undo that changed nothing', () => {
    stuck = true;
    let t = 0;
    const cells: Cells = { x: 0, y: 0 };
    const h = createHistory(cells, { coalesceWindowMs: 100, now: () => t });
    const outer = h.beginJournal({ label: 'outer' });
    outer.applyOps([stuckOp], 'stuck');
    const child = outer.beginJournal({ label: 'child' });
    const keyed = (from: number, to: number): Op => ({ ...set('x', from, to), coalesceKey: 'x', invert: () => keyed(to, from) });
    child.applyOps([keyed(0, 1)], 'x');
    t += 1;
    child.applyOps([keyed(1, 0)], 'x');
    expect(child.entries().undo).toHaveLength(1);
    child.suspend();
    outer.applyOps([set('x', 0, 2)], 'x2');
    outer.applyOps([set('x', 2, 5)], 'x5');
    outer.resumeJournal(child);
    child.undo();
    expect(cells.x).toBe(0);

    expect(() => outer.cancel()).toThrow(/cannot undo/);
    expect(cells.x).toBe(0);
    stuck = false;
    outer.cancel();
    expect(cells).toEqual({ x: 0, y: 0 });
  });

  it('keeps an undo and the redo after it in the log when a write came between the entry and the undo', () => {
    stuck = true;
    const cells: Cells = { x: 2, y: 0 };
    const h = createHistory(cells);
    const outer = h.beginJournal({ label: 'outer' });
    outer.applyOps([stuckOp], 'stuck');
    const child = outer.beginJournal({ label: 'child' });
    child.applyOps([set('x', 2, 1)], 'x1');
    child.suspend();
    outer.applyOps([set('x', 1, 0)], 'x0');
    outer.resumeJournal(child);
    child.cancel();
    expect(cells.x).toBe(2);
    // The undo finds 2, not the 0 its entry wrote, so the redo does not put back what it replaced.
    outer.undo();
    outer.redo();
    expect(cells.x).toBe(0);
    expect(() => outer.cancel()).toThrow(/cannot undo/);
    expect(cells.x).toBe(0);
    stuck = false;
    outer.cancel();
    expect(cells.x).toBe(2);
  });
});
