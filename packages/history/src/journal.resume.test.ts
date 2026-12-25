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

describe('history.resumeJournal', () => {
  it('re-activates a suspended journal so applyOps works again', () => {
    const adapter = { values: [] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });

    j.applyOps([pushOp(1)], 'a');
    j.suspend();

    parent.resumeJournal(j);
    expect(j.isActive()).toBe(true);
    j.applyOps([pushOp(2)], 'b');
    expect(adapter.values).toEqual([1, 2]);
  });

  it('the resumed journal preserves its inner undo stack — undo reaches pre-suspend state', () => {
    const adapter = { values: [] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });

    j.applyOps([pushOp(1)], 'a');
    j.applyOps([pushOp(2)], 'b');
    j.suspend();

    parent.resumeJournal(j);
    j.undo();
    expect(adapter.values).toEqual([1]);
    j.undo();
    expect(adapter.values).toEqual([]);
  });

  it('resuming an already-cancelled journal throws', () => {
    const adapter = { values: [] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });

    j.cancel();

    expect(() => parent.resumeJournal(j)).toThrow();
  });

  it('throws for a journal another history opened, leaving it suspended', () => {
    const a = createHistory({ values: [] as number[] });
    const b = createHistory({ values: [] as number[] });
    const j = a.beginJournal({ label: 'session' });
    j.suspend();

    expect(() => b.resumeJournal(j)).toThrow(/another history/);
    expect(j.isActive()).toBe(false);
    expect(b.activeJournal?.()).toBeNull();
    a.resumeJournal(j);
    expect(a.activeJournal?.()).toBe(j);
  });

  it('throws for a nested journal resumed through a history its enclosing journal was not opened on', () => {
    const a = createHistory({ values: [] as number[] });
    const b = createHistory({ values: [] as number[] });
    const outer = a.beginJournal({ label: 'outer' });
    const inner = outer.beginJournal({ label: 'inner' });
    inner.suspend();

    expect(() => b.resumeJournal(inner)).toThrow(/another history/);
    expect(inner.isActive()).toBe(false);
    a.resumeJournal(inner);
    expect(inner.isActive()).toBe(true);
  });
});

describe('journal.resumeJournal', () => {
  it('resumes a journal opened inside it and suspended', () => {
    const adapter = { values: [] as number[] };
    const outer = createHistory(adapter).beginJournal({ label: 'outer' });
    const inner = outer.beginJournal({ label: 'inner' });
    inner.applyOps([pushOp(1)], 'a');
    inner.suspend();
    outer.resumeJournal(inner);
    expect(inner.isActive()).toBe(true);
    inner.applyOps([pushOp(2)], 'b');
    expect(adapter.values).toEqual([1, 2]);
  });

  it('throws when it is not active itself', () => {
    const outer = createHistory({ values: [] as number[] }).beginJournal({ label: 'outer' });
    const inner = outer.beginJournal({ label: 'inner' });
    inner.suspend();
    outer.suspend();
    expect(() => outer.resumeJournal(inner)).toThrow(/not active/);
  });
});
