import { describe, expect, it } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

interface Box { v: number }

function setV(from: number, to: number): Op {
  return { apply(a: Box) { a.v = to; }, invert: () => setV(to, from) };
}

describe('Journal.dropRedo', () => {
  it('empties the journal\'s redo stack, leaving its undo stack and the state alone', () => {
    const box: Box = { v: 0 };
    const history = createHistory(box);
    const journal = history.beginJournal({ label: 'Edit' });
    journal.applyOps([setV(0, 1)], 'one');
    journal.applyOps([setV(1, 2)], 'two');
    journal.undo();
    journal.dropRedo();
    expect(journal.canRedo()).toBe(false);
    expect(journal.entries().undo).toHaveLength(1);
    expect(box.v).toBe(1);
  });

  it('empties a suspended journal\'s redo, so resuming it brings none back', () => {
    const box: Box = { v: 0 };
    const history = createHistory(box);
    const journal = history.beginJournal({ label: 'Edit' });
    journal.applyOps([setV(0, 1)], 'one');
    journal.applyOps([setV(1, 2)], 'two');
    journal.undo();
    journal.suspend();
    journal.dropRedo();
    history.resumeJournal(journal);
    expect(journal.canRedo()).toBe(false);
    expect(journal.entries().undo).toHaveLength(1);
    expect(box.v).toBe(1);
  });

  it.each(['commit', 'cancel'] as const)('throws once the journal is closed (%s)', (close) => {
    const journal = createHistory({ v: 0 }).beginJournal({ label: 'Edit' });
    journal[close]();
    expect(() => journal.dropRedo()).toThrow('Journal is closed');
  });
});
