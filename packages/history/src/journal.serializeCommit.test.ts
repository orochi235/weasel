import { describe, expect, it } from 'vitest';
import { createHistory, type CreateHistoryOptions, type History } from './history';
import type { Journal } from './journal';
import type { Op } from './op';

interface Doc { value: number }

function setOp(from: number, to: number, coalesceKey?: string): Op {
  return {
    name: 'test:set', args: { from, to }, ...(coalesceKey ? { coalesceKey } : {}),
    apply(a: Doc) { a.value = to; },
    invert: () => setOp(to, from, coalesceKey),
  } as Op;
}

/** What `serialize` saves with the journal `build` leaves open, beside what it saves once that journal commits: a save
 *  is meant to hold what the commit would record. */
function bothWays(options: CreateHistoryOptions, build: (h: History, doc: Doc) => Journal) {
  const run = (commit: boolean) => {
    const doc: Doc = { value: 0 };
    const h = createHistory(doc, { now: () => 0, ...options });
    const journal = build(h, doc);
    if (commit) journal.commit();
    return h.serialize();
  };
  return { open: run(false), committed: run(true) };
}

/** Push `from → to`, keeping the value in step. */
function edit(h: History, doc: Doc, to: number, label = `v${to}`): void {
  h.applyOps([setOp(doc.value, to)], label);
}

describe('History.serialize with a journal open saves what its commit would record', () => {
  it('evicts a kept branch past the cap', () => {
    const { open, committed } = bothWays({ branching: true, historyLimit: 2 }, (h, doc) => {
      edit(h, doc, 1, 'A');
      edit(h, doc, 2, 'B');
      h.undo();
      h.undo();
      edit(h, doc, 3, 'C');
      edit(h, doc, 4, 'D');
      h.undo();
      h.undo();
      const j = h.beginJournal({ label: 'E' });
      j.applyOps([setOp(doc.value, 5)], 'e');
      return j;
    });
    expect(open).toEqual(committed);
    expect(open.branches ?? []).toHaveLength(1);
  });

  it('keeps the whole entries under a fractional limit', () => {
    const { open, committed } = bothWays({ historyLimit: 1.5 }, (h, doc) => {
      edit(h, doc, 1);
      const j = h.beginJournal({ label: 'j' });
      j.applyOps([setOp(doc.value, 2)], 'two');
      return j;
    });
    expect(open).toEqual(committed);
    expect(open.undoStack.map((e) => e.label)).toEqual(['j']);
  });

  it('evicts a branch stranded at the floor the commit raises', () => {
    const { open, committed } = bothWays({ branching: true, historyLimit: 1 }, (h, doc) => {
      edit(h, doc, 1, 'A');
      h.undo();
      edit(h, doc, 2, 'B');
      const j = h.beginJournal({ label: 'C' });
      j.applyOps([setOp(doc.value, 3)], 'c');
      return j;
    });
    expect(open).toEqual(committed);
    expect(open.droppedEntries ?? 0).toBe(0);
  });

  for (const sealed of [false, true]) {
    it(`${sealed ? 'starts a new entry after a sealed' : 'folds into a live'} keyed run`, () => {
      const { open, committed } = bothWays({ historyLimit: 1 }, (h, doc) => {
        doc.value = 1;
        h.recordEntry([setOp(0, 1, 'title')], 'title', { coalesceKey: 'title' });
        if (sealed) h.seal();
        const j = h.beginJournal({ label: 'session' });
        doc.value = 2;
        j.recordEntry([setOp(1, 2, 'title')], 'title', { coalesceKey: 'title' });
        return j;
      });
      expect(open).toEqual(committed);
      expect(open.undoStack).toHaveLength(1);
      expect(open.undoStack[0]!.forwardOps).toHaveLength(sealed ? 1 : 2);
    });
  }

  const keyed = (into: Pick<History, 'recordEntry'>, doc: Doc, to: number): void => {
    into.recordEntry([setOp(doc.value, to, 'title')], 'title', { coalesceKey: 'title' });
    doc.value = to;
  };

  it('starts a new entry for a journal suspended since it opened, over a keyed run pushed meanwhile', () => {
    const { open, committed } = bothWays({}, (h, doc) => {
      const j = h.beginJournal({ label: 'session' });
      j.suspend();
      keyed(h, doc, 1);
      h.resumeJournal(j);
      keyed(j, doc, 2);
      return j;
    });
    expect(open).toEqual(committed);
    expect(open.undoStack).toHaveLength(2);
  });

  for (const suspends of [false, true]) {
    it(`folds the keyed edit of a journal inside${suspends ? ' and suspended' : ''} into the run beneath both`, () => {
      const run = (commit: boolean) => {
        const doc: Doc = { value: 0 };
        const h = createHistory(doc, { now: () => 0 });
        keyed(h, doc, 1);
        const outer = h.beginJournal({ label: 'outer' });
        const child = outer.beginJournal({ label: 'child' });
        keyed(child, doc, 2);
        if (suspends) child.suspend();
        if (commit) {
          if (suspends) outer.resumeJournal(child);
          child.commit();
          outer.commit();
        }
        return h.serialize();
      };
      expect(run(false)).toEqual(run(true));
      expect(run(false).undoStack).toHaveLength(1);
    });
  }
});
