import { describe, expect, it } from 'vitest';
import { createHistory, type CreateHistoryOptions, type Op } from '@weasel-js/history';
import { beginHistorySession } from './historySession';

/** A history over named numbers, with `set` coalescing by name inside 10 ms and `wait` stepping past that. */
function open(options: CreateHistoryOptions = {}) {
  const doc: Record<string, number> = { x: 0, y: 0, z: 0 };
  let now = 0;
  const history = createHistory(doc, { now: () => now, coalesceWindowMs: 10, ...options });
  const setOp = (key: string, from: number, to: number): Op => ({
    coalesceKey: key, apply: () => { doc[key] = to; }, invert: () => setOp(key, to, from),
  });
  return {
    doc, history,
    set: (key: string, to: number) => history.applyOps([setOp(key, doc[key]!, to)], `${key}${to}`),
    wait: () => { now += 100; },
    labels: () => {
      const { undo, redo } = history.entries();
      return [undo.map((e) => e.label), redo.map((e) => e.label)];
    },
  };
}

describe('discarding a session recorded straight to the history', () => {
  it('brings back what was to redo at entry, whether or not the history branches', () => {
    for (const branching of [false, true]) {
      const t = open({ branching });
      t.set('x', 1);
      t.set('y', 1);
      t.set('z', 1);
      t.history.goto(1);
      const session = beginHistorySession(t.history);
      t.history.redo();
      t.set('x', 5);
      session.discard();
      expect(t.doc).toEqual({ x: 1, y: 0, z: 0 });
      expect(t.labels()).toEqual([['x1'], ['y1', 'z1']]);
      expect(t.history.branches()).toHaveLength(1);
      t.history.goto(3);
      expect(t.doc).toEqual({ x: 1, y: 1, z: 1 });
      t.history.goto(0);
      expect(t.doc).toEqual({ x: 0, y: 0, z: 0 });
    }
  });

  it('leaves the redo stack alone when it pushed nothing', () => {
    const t = open();
    t.set('x', 1);
    t.set('y', 1);
    t.history.undo();
    const before = t.history.entries();
    const session = beginHistorySession(t.history);
    t.history.undo();
    t.history.goto(2);
    session.discard();
    expect(t.history.entries()).toEqual(before);
  });

  it('keeps no edit of the session as a branch, partway along one from before it included', () => {
    const t = open({ branching: true });
    t.set('x', 1);
    const session = beginHistorySession(t.history);
    t.set('y', 1);
    t.history.undo();
    t.set('z', 1);
    t.history.goto(0);
    t.set('y', 9);
    session.discard();
    expect(t.labels()).toEqual([['x1'], []]);
    expect(t.history.branches()).toEqual([]);
    t.history.undo();
    expect(t.history.branches()).toMatchObject([{ label: 'x1', length: 1 }]);
  });

  it('applies again an entry it undid when a capped history evicted the one before it', () => {
    const t = open({ historyLimit: 2 });
    t.set('x', 1);
    t.set('y', 1);
    const session = beginHistorySession(t.history);
    t.history.undo();
    t.set('z', 1);
    t.set('x', 2);
    session.discard();
    expect(t.doc).toEqual({ x: 1, y: 1, z: 0 });
    expect(t.labels()).toEqual([['y1'], []]);
  });

  it('takes back an edit coalesced into an entry from before it that was since evicted', () => {
    const t = open({ historyLimit: 1 });
    t.set('x', 1);
    const session = beginHistorySession(t.history);
    t.set('x', 2);
    t.set('y', 1);
    session.discard();
    expect(t.doc).toEqual({ x: 1, y: 0, z: 0 });
  });

  it('takes back a redo of an entry from before it that was since evicted', () => {
    const t = open({ historyLimit: 1 });
    t.set('x', 1);
    t.history.undo();
    const session = beginHistorySession(t.history);
    t.history.redo();
    t.set('y', 1);
    session.discard();
    expect(t.doc).toEqual({ x: 0, y: 0, z: 0 });
  });

  it('takes back the whole of an evicted entry its edits coalesced into, and one undo makes them again', () => {
    const t = open({ historyLimit: 1 });
    const session = beginHistorySession(t.history);
    t.set('x', 1);
    t.set('x', 2);
    t.set('y', 1);
    session.discard();
    expect(t.doc).toEqual({ x: 0, y: 0, z: 0 });
    expect(t.labels()).toEqual([['Discard'], []]);
    t.history.undo();
    expect(t.doc).toEqual({ x: 2, y: 0, z: 0 });
  });

  it('takes back its edits after the history is cleared', () => {
    const t = open();
    const session = beginHistorySession(t.history);
    t.set('x', 1);
    t.history.clear();
    session.discard();
    expect(t.doc.x).toBe(0);
  });

  it('puts back an entry its edit coalesced into so that undo returns to before that entry', () => {
    for (const branching of [false, true]) {
      const t = open({ branching });
      t.set('x', 1);
      const session = beginHistorySession(t.history);
      t.set('x', 2);
      session.discard();
      expect(t.doc.x).toBe(1);
      t.history.undo();
      expect(t.doc.x).toBe(0);
      expect(t.history.branches()).toHaveLength(1);
      t.history.redo();
      expect(t.doc.x).toBe(1);
    }
  });
});
