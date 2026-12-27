/** The parent's step for a journal's commit lists what the journal did, in order: replayed on a copy of the document the
 *  journal opened on, it makes the document the journal left. */
import { describe, expect, it } from 'vitest';
import { createHistory, type History } from './history';
import type { Journal } from './journal';
import type { Op } from './op';

type Doc = Record<string, number>;

/** Sets `key`, reporting a no-op when it already holds `to`. */
function setOp(key: string, from: number, to: number): Op {
  return {
    name: 'set', args: { key, from, to }, coalesceKey: key,
    apply(a: Doc) {
      if (a[key] === to) return 'noop';
      a[key] = to;
      return true;
    },
    invert: () => setOp(key, to, from),
  };
}

function expectReplays(act: (j: Journal, doc: Doc, h: History) => void): void {
  const doc: Doc = { x: 0, y: 0 };
  const h = createHistory(doc, { coalesceWindowMs: 100, now: () => 0 });
  const copy: Doc = { ...doc };
  h.observe((step) => {
    for (const op of step.entries.flatMap((e) => e.applied)) expect(op.apply(copy)).toBe(true);
  });
  const j = h.beginJournal({ label: 'session' });
  act(j, doc, h);
  j.commit();
  expect(h.undoDepth()).toBe(1);
  expect(copy).toEqual(doc);
}

describe("a commit's step on the parent", () => {
  it('has the undo of an edit made before a journal inside wrote', () => {
    expectReplays((j, doc) => {
      j.applyOps([setOp('x', 0, 1)], 'x');
      const child = j.beginJournal({ label: 'child' });
      child.applyOps([setOp('y', 0, 1)], 'y');
      child.suspend();
      j.undo();
      j.resumeJournal(child);
      child.commit();
      expect(doc).toEqual({ x: 0, y: 1 });
    });
  });

  it('has a field only an earlier batch of a coalesced run changed', () => {
    expectReplays((j) => {
      j.applyOps([setOp('x', 0, 1), setOp('y', 0, 1)], 'move');
      j.applyOps([setOp('x', 1, 1), setOp('y', 1, 2)], 'move');
    });
  });

  it('has every change of a coalesced run a journal inside wrote between', () => {
    expectReplays((j) => {
      j.applyOps([setOp('x', 0, 1)], 'move');
      const child = j.beginJournal({ label: 'child' });
      child.applyOps([setOp('y', 0, 1)], 'y');
      child.commit();
      j.applyOps([setOp('x', 1, 2)], 'move');
      j.applyOps([setOp('x', 2, 3)], 'move');
    });
  });

  it('has every change of a coalesced batch that writes one key twice', () => {
    expectReplays((j) => {
      j.applyOps([setOp('x', 0, 1), setOp('x', 1, 2), setOp('y', 0, 1)], 'move');
      j.applyOps([setOp('x', 2, 3), setOp('x', 3, 4), setOp('y', 1, 1)], 'move');
    });
  });
});
