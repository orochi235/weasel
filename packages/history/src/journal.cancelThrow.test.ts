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
