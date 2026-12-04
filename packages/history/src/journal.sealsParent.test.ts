import { describe, it, expect } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

interface Box { v: number }

function setOp(from: number, to: number): Op {
  return { coalesceKey: 'v', apply(a: Box) { a.v = to; }, invert: () => setOp(to, from) };
}

describe('a suspended journal', () => {
  it('ends the parent coalescing run its edits landed on', () => {
    const box: Box = { v: 0 };
    const parent = createHistory(box, { coalesceWindowMs: 500, now: () => 0 });
    parent.applyOps([setOp(0, 1)], 'Move');
    const j = parent.beginJournal({ label: 'session' });
    j.applyOps([setOp(1, 2)], 'Move');
    j.suspend();
    parent.applyOps([setOp(2, 3)], 'Move');

    expect(parent.undoDepth()).toBe(2);
    parent.undo();
    expect(box.v).toBe(2);
  });

  it('ends the run in the journal it was opened inside', () => {
    const box: Box = { v: 0 };
    const parent = createHistory(box, { coalesceWindowMs: 500, now: () => 0 });
    const outer = parent.beginJournal({ label: 'outer' });
    outer.applyOps([setOp(0, 1)], 'Move');
    const inner = outer.beginJournal({ label: 'inner' });
    inner.applyOps([setOp(1, 2)], 'Move');
    inner.suspend();
    outer.applyOps([setOp(2, 3)], 'Move');

    expect(outer.entries().undo).toHaveLength(2);
  });

  it('ends its own coalescing run, so the edits made beneath it stay undoable', () => {
    const box: Box = { v: 0 };
    const parent = createHistory(box, { coalesceWindowMs: 500, now: () => 0 });
    const j = parent.beginJournal({ label: 'session' });
    j.applyOps([setOp(0, 1)], 'Move');
    j.suspend();
    parent.applyOps([setOp(1, 5)], 'Move');
    parent.resumeJournal(j);
    j.applyOps([setOp(5, 2)], 'Move');

    expect(j.entries().undo).toHaveLength(2);
    j.undo();
    expect(box.v).toBe(5);
  });
});

describe('a journal closed after a suspend', () => {
  const resumedOver = () => {
    const box: Box = { v: 0 };
    const parent = createHistory(box, { coalesceWindowMs: 500, now: () => 0 });
    const j = parent.beginJournal({ label: 'session' });
    j.applyOps([setOp(0, 1)], 'Move');
    j.suspend();
    parent.applyOps([setOp(1, 2)], 'Move');
    parent.resumeJournal(j);
    return { box, parent, j };
  };

  it('ends the parent run its cancel undid beneath', () => {
    const { box, parent, j } = resumedOver();
    j.cancel();
    parent.applyOps([setOp(box.v, 3)], 'Move');

    expect(parent.undoDepth()).toBe(2);
    parent.undo();
    expect(box.v).toBe(0);
  });

  it('commits as its own entry rather than folding into one recorded above its edits', () => {
    const box: Box = { v: 1 };
    const parent = createHistory(box, { now: () => 0 });
    const j = parent.beginJournal({ label: 'session' });
    j.recordEntry([setOp(0, 1)], 'Move', { coalesceKey: 'k' });
    j.suspend();
    box.v = 2;
    parent.recordEntry([setOp(1, 2)], 'Move', { coalesceKey: 'k' });
    parent.resumeJournal(j);
    j.commit();

    expect(parent.undoDepth()).toBe(2);
  });
});
