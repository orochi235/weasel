import { describe, expect, it } from 'vitest';
import { createHistory, type Op } from './index';
import { commitJournalsWithin } from './journal';

function counter() {
  const state = { n: 0 };
  const add = (by: number): Op => ({ apply: () => { state.n += by; }, invert: () => add(-by) });
  return { state, add, history: createHistory(state) };
}

describe('commitJournalsWithin', () => {
  it('commits active and suspended journals inside, innermost first, keeping their edits and leaving the outer open', () => {
    const { state, add, history } = counter();
    const outer = history.beginJournal({ label: 'outer' });
    const a = outer.beginJournal({ label: 'a' });
    a.applyOps([add(1)], 'one');
    a.suspend();
    const b = outer.beginJournal({ label: 'b' });
    const inner = b.beginJournal({ label: 'inner' });
    inner.applyOps([add(10)], 'ten');
    commitJournalsWithin(outer);
    expect([a.isActive(), b.isActive(), inner.isActive()]).toEqual([false, false, false]);
    expect(outer.isActive()).toBe(true);
    expect(outer.entries().undo.map((e) => e.label).sort()).toEqual(['a', 'b']);
    outer.commit();
    expect(state.n).toBe(11);
    expect(history.undoDepth()).toBe(1);
  });

  it('resumes a suspended journal opened before the active one', () => {
    const { state, add, history } = counter();
    const outer = history.beginJournal({ label: 'outer' });
    const a = outer.beginJournal({ label: 'a' });
    a.suspend();
    const b = outer.beginJournal({ label: 'b' });
    b.suspend();
    outer.resumeJournal(a);
    a.applyOps([add(2)], 'two');
    commitJournalsWithin(outer);
    expect([a.isActive(), b.isActive()]).toEqual([false, false]);
    outer.commit();
    expect(state.n).toBe(2);
  });
});
