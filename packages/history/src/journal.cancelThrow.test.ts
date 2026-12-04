import { describe, it, expect } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

interface Box { x: number }

const setX = (to: number): Op => ({ apply(a: Box) { a.x = to; }, invert: () => setX(0) });
const unundoable = (to: number): Op => ({
  apply(a: Box) { a.x = to; },
  invert: () => ({ apply() { throw new Error('cannot undo'); }, invert: () => unundoable(to) }),
});

describe('Journal.cancel throwing while it cancels a suspended journal inside it', () => {
  it('leaves that journal holding the enclosing journal, which refuses edits', () => {
    const box: Box = { x: 0 };
    const outer = createHistory(box).beginJournal({ label: 'outer' });
    const child = outer.beginJournal({ label: 'child' });
    child.applyOps([unundoable(1)], 'stuck');
    child.suspend();

    expect(() => outer.cancel()).toThrow(/cannot undo/);
    expect(child.isActive()).toBe(true);
    expect(() => outer.applyOps([setX(2)], 'under')).toThrow(/already active/);
    expect(box.x).toBe(1);
  });
});
