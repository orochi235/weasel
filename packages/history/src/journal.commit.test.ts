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

describe('Journal.commit', () => {
  it('flushes net forward ops to parent as one entry without re-applying', () => {
    const adapter = { values: [] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });

    j.applyOps([pushOp(1)], 'a');
    j.applyOps([pushOp(2), pushOp(3)], 'b');
    expect(adapter.values).toEqual([1, 2, 3]);

    j.commit('Edit Path');

    // Scene unchanged by commit itself
    expect(adapter.values).toEqual([1, 2, 3]);
    // Parent has exactly one new entry
    expect(parent.entries().undo.length).toBe(1);
    expect(parent.entries().undo[0].label).toBe('Edit Path');
  });

  it('parent undo after commit rolls back the entire session', () => {
    const adapter = { values: [] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });

    j.applyOps([pushOp(1)], 'a');
    j.applyOps([pushOp(2)], 'b');
    j.commit('Edit');

    parent.undo();
    expect(adapter.values).toEqual([]);
  });

  it('labels the entry with the label the journal opened with when commit names none', () => {
    const parent = createHistory({ values: [] as number[] });
    const j = parent.beginJournal({ label: 'session' });
    j.applyOps([pushOp(1)], 'a');
    j.commit();
    expect(parent.entries().undo[0].label).toBe('session');
  });

  it('committing an empty journal pushes nothing to parent', () => {
    const adapter = { values: [] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });

    j.commit('Empty');

    expect(parent.entries().undo.length).toBe(0);
    expect(j.isActive()).toBe(false);
  });

  it('throws when committing a suspended journal', () => {
    const adapter = { values: [] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });
    j.suspend();
    expect(() => j.commit('x')).toThrow();
  });

  it('is closed by the time the parent tells its listeners of the new entry', () => {
    const adapter = { values: [] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });
    j.applyOps([pushOp(1)], 'a');
    const seen: unknown[] = [];
    parent.subscribe(() => {
      seen.push(parent.activeJournal?.());
      if (seen.length === 1) parent.applyOps([pushOp(2)], 'follow-up');
    });

    j.commit('session');

    expect(seen[0]).toBeNull();
    expect(adapter.values).toEqual([1, 2]);
    expect(parent.undoDepth()).toBe(2);
  });

  it('lets go of its own entries, undone ones included, as a cancel does', () => {
    const adapter = { values: [] as number[] };
    const parent = createHistory(adapter);
    const j = parent.beginJournal({ label: 'session' });
    j.applyOps([pushOp(1)], 'a');
    j.applyOps([pushOp(2)], 'b');
    j.applyOps([pushOp(3)], 'c');
    j.undo();
    let heard = 0;
    j.subscribe(() => heard++);

    j.commit();
    expect(j.entries()).toEqual({ undo: [], redo: [] });
    expect(heard).toBe(1);
    parent.undo();
    expect(adapter.values).toEqual([]);
    parent.redo();
    expect(adapter.values).toEqual([1, 2]);
  });
});
