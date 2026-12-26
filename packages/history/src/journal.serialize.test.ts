import { describe, expect, it } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';
import type { RebuildOp } from './restore';

interface Doc { value: number }

function setOp(from: number, to: number): Op {
  return {
    name: 'test:set',
    args: { from, to },
    apply(a: Doc) { a.value = to; },
    invert: () => setOp(to, from),
  } as Op;
}

const rebuildOp: RebuildOp = (name, args) => {
  if (name !== 'test:set') return null;
  const { from, to } = args as { from: number; to: number };
  return setOp(from, to);
};

/** A history restored from `saved` over a document reloaded at `value`. */
function reloaded(saved: ReturnType<ReturnType<typeof createHistory>['serialize']>, value: number, branching = false) {
  const doc: Doc = { value };
  const h = createHistory(doc, { rebuildOp, branching });
  h.restore(saved);
  return { doc, h };
}

describe('History.serialize with a journal open', () => {
  it('saves the journal\'s edits as the entry its commit would record, over the edit beneath it', () => {
    const doc: Doc = { value: 0 };
    const h = createHistory(doc);
    h.applyOps([setOp(0, 1)], 'first');
    const j = h.beginJournal({ label: 'session' });
    j.applyOps([setOp(1, 2)], 'a');
    j.applyOps([setOp(2, 3)], 'b');

    const saved = h.serialize();
    expect(saved.undoStack.map((e) => e.label)).toEqual(['first', 'session']);
    expect(saved.nextEntryId).toBe(saved.undoStack.at(-1)!.id + 1);

    const { doc: back, h: again } = reloaded(saved, doc.value);
    again.undo();
    expect(back.value).toBe(1);
    again.undo();
    expect(back.value).toBe(0);
    again.redo();
    again.redo();
    expect(back.value).toBe(3);
    // The live history is left as it was.
    expect(h.entries().undo.map((e) => e.label)).toEqual(['first']);
  });

  it('leaves out the redo stack a commit would retire, and the journal\'s own undone edits', () => {
    const doc: Doc = { value: 0 };
    const h = createHistory(doc);
    h.applyOps([setOp(0, 1)], 'first');
    h.applyOps([setOp(1, 5)], 'undone');
    h.undo();
    const j = h.beginJournal({ label: 'session' });
    j.applyOps([setOp(1, 2)], 'kept');
    j.applyOps([setOp(2, 9)], 'taken back');
    j.undo();

    const saved = h.serialize();
    expect(saved.redoStack).toEqual([]);
    const { doc: back, h: again } = reloaded(saved, doc.value);
    expect(back.value).toBe(2);
    expect(again.canRedo()).toBe(false);
    again.undo();
    expect(back.value).toBe(1);
  });

  it('keeps the redo stack as a branch on a branching history, as a commit would', () => {
    const doc: Doc = { value: 0 };
    const h = createHistory(doc, { branching: true });
    h.applyOps([setOp(0, 1)], 'first');
    h.applyOps([setOp(1, 5)], 'undone');
    h.undo();
    h.beginJournal({ label: 'session' }).applyOps([setOp(1, 2)], 'a');

    const saved = h.serialize();
    expect(saved.redoStack).toEqual([]);
    const { doc: back, h: again } = reloaded(saved, doc.value, true);
    again.undo();
    expect(back.value).toBe(1);
    const other = again.branches().find((b) => b.label === 'undone')!;
    again.switchBranch(other.id);
    again.redo();
    expect(back.value).toBe(5);
  });

  it('saves suspended and nested journals, and reloads to undo to the state before them', () => {
    const doc: Doc = { value: 0 };
    const h = createHistory(doc);
    h.applyOps([setOp(0, 1)], 'first');
    const outer = h.beginJournal({ label: 'outer' });
    outer.applyOps([setOp(1, 2)], 'o');
    const inner = outer.beginJournal({ label: 'inner' });
    inner.applyOps([setOp(2, 3)], 'i');
    inner.suspend();
    outer.suspend();
    const later = h.beginJournal({ label: 'later' });
    later.applyOps([setOp(3, 4)], 'l');

    const saved = h.serialize();
    expect(saved.undoStack.map((e) => e.label)).toEqual(['first', 'outer', 'later']);

    const { doc: back, h: again } = reloaded(saved, doc.value);
    again.undo();
    expect(back.value).toBe(3);
    again.undo();
    expect(back.value).toBe(1);
    again.undo();
    expect(back.value).toBe(0);
  });

  it('saves nothing for a journal that applied nothing or was canceled', () => {
    const doc: Doc = { value: 0 };
    const h = createHistory(doc);
    h.applyOps([setOp(0, 1)], 'first');
    const gone = h.beginJournal({ label: 'gone' });
    gone.applyOps([setOp(1, 7)], 'x');
    gone.cancel();
    h.beginJournal({ label: 'empty' });

    const saved = h.serialize();
    expect(saved.undoStack.map((e) => e.label)).toEqual(['first']);
    expect(saved.nextEntryId).toBe(h.nextEntryId());
  });

  it('carries the selection the journal opened under', () => {
    let selected: readonly string[] = ['a'];
    const selection = { get: () => selected, set: (ids: readonly string[]) => { selected = ids; } };
    const h = createHistory({ value: 0 }, { selection });
    const j = h.beginJournal({ label: 'session' });
    selected = ['b'];
    j.applyOps([setOp(0, 1)], 'a');

    expect(h.serialize().undoStack.at(-1)!.selectionBefore).toEqual(['a']);
  });

  it('cuts the oldest entries past historyLimit, as a commit would', () => {
    const doc: Doc = { value: 0 };
    const h = createHistory(doc, { historyLimit: 1 });
    h.applyOps([setOp(0, 1)], 'first');
    h.beginJournal({ label: 'session' }).applyOps([setOp(1, 2)], 'a');

    const saved = h.serialize();
    expect(saved.undoStack.map((e) => e.label)).toEqual(['session']);
    expect(saved.floor).toBe(h.entries().undo[0]!.id);
  });
});

describe('History.restore with a journal open', () => {
  it('refuses while a journal is suspended, so its edits cannot be recorded twice', () => {
    const doc: Doc = { value: 0 };
    const h = createHistory(doc, { rebuildOp, now: () => 0 });
    h.applyOps([setOp(0, 5)], 'before');
    const j = h.beginJournal({ label: 'session' });
    j.applyOps([setOp(5, 1)], 'a');
    j.suspend();
    const saved = h.serialize();
    h.applyOps([setOp(1, 2)], 'after');
    expect(() => h.restore(saved)).toThrow(/still open/);
    expect(() => h.restore(saved, { recovery: 'best-effort' })).toThrow(/still open/);
    expect(h.entries().undo.map((e) => e.label)).toEqual(['before', 'after']);
  });

  it('refuses while a suspended journal holds another', () => {
    const h = createHistory({ value: 0 } as Doc, { rebuildOp });
    const outer = h.beginJournal({ label: 'outer' });
    const inner = outer.beginJournal({ label: 'inner' });
    inner.applyOps([setOp(0, 1)], 'a');
    inner.suspend();
    outer.suspend();
    expect(() => h.restore(h.serialize())).toThrow(/still open/);
  });

  it('accepts once the journal has committed or canceled', () => {
    const doc: Doc = { value: 0 };
    const h = createHistory(doc, { rebuildOp });
    const first = h.beginJournal({ label: 'kept' });
    first.applyOps([setOp(0, 1)], 'a');
    first.suspend();
    const saved = h.serialize();
    h.resumeJournal(first);
    first.commit();
    h.restore(saved);
    expect(h.entries().undo.map((e) => e.label)).toEqual(['kept']);
    const second = h.beginJournal({ label: 'dropped' });
    second.applyOps([setOp(1, 2)], 'b');
    second.suspend();
    h.resumeJournal(second);
    second.cancel();
    h.restore(saved);
    h.undo();
    expect(doc.value).toBe(0);
  });
});
