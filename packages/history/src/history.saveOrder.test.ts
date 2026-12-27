import { describe, expect, it } from 'vitest';
import { _journalAccessInternal, createHistory, type CreateHistoryOptions, type History, type SerializedHistory } from './history';
import type { Journal } from './journal';
import type { Op } from './op';
import type { RebuildOp } from './restore';

interface Doc { v: number }

/** Adds `by`: relative, so an entry saved twice or in the wrong order shows in the value. */
function addOp(by: number): Op {
  return { name: 'test:add', args: { by }, apply(a: Doc) { a.v += by; }, invert: () => addOp(-by) } as Op;
}

/** Sets the value: absolute, as a coalesced run must be. */
function setOp(from: number, to: number): Op {
  return { name: 'test:set', args: { from, to }, coalesceKey: 'v', apply(a: Doc) { a.v = to; }, invert: () => setOp(to, from) } as Op;
}

const rebuildOp: RebuildOp = (name, args) => {
  if (name === 'test:add') return addOp((args as { by: number }).by);
  if (name === 'test:set') return setOp((args as { from: number }).from, (args as { to: number }).to);
  return null;
};

/** A history over a document, noting every value the document holds after each call. */
function open(options: CreateHistoryOptions = {}) {
  const doc: Doc = { v: 0 };
  const h = createHistory(doc, { now: () => 0, ...options });
  const seen = new Set([0]);
  const note = () => seen.add(doc.v);
  return {
    doc, h, seen,
    push: (by: number) => { h.applyOps([addOp(by)], `+${by}`); note(); },
    edit: (j: Journal, by: number) => { j.applyOps([addOp(by)], `+${by}`); note(); },
    undo: () => { h.undo(); note(); },
  };
}

/** `h` saved and restored over a document at `doc`'s value, walked to the bottom and back to the top: the values on the
 *  way, which should all be ones the document held, starting at 0 and ending where it was saved. */
function reloadAndWalk(h: History | SerializedHistory, doc: Doc, options: CreateHistoryOptions = {}, bottom = 0): number[] {
  const back: Doc = { v: doc.v };
  const again = createHistory(back, { rebuildOp, ...options });
  again.restore(JSON.parse(JSON.stringify('serialize' in h ? h.serialize() : h)));
  const values = [back.v];
  while (again.canUndo()) { again.undo(); values.push(back.v); }
  expect(values.at(-1)).toBe(bottom);
  while (again.canRedo()) { again.redo(); values.push(back.v); }
  expect(values.at(-1)).toBe(doc.v);
  return values;
}

function expectSeen(values: number[], seen: Set<number>): void {
  for (const v of values) expect(seen, `value ${v}`).toContain(v);
}

describe('History.serialize saves in the order the writes were made', () => {
  for (const branching of [false, true]) {
    it(`journal, suspend, push${branching ? ', branching' : ''}`, () => {
      const t = open({ branching });
      const j = t.h.beginJournal({ label: 'j' });
      t.edit(j, 1);
      j.suspend();
      t.push(10);
      expectSeen(reloadAndWalk(t.h, t.doc, { branching }), t.seen);
    });
  }

  it('journal, suspend, push, resume, journal', () => {
    const t = open();
    const j = t.h.beginJournal({ label: 'j' });
    t.edit(j, 1);
    j.suspend();
    t.push(10);
    t.h.resumeJournal(j);
    t.edit(j, 100);
    const values = reloadAndWalk(t.h, t.doc);
    expectSeen(values, t.seen);
    expect(values).toEqual([111, 11, 1, 0, 1, 11, 111]);
  });

  it('two suspended journals with pushes between', () => {
    const t = open();
    const a = t.h.beginJournal({ label: 'a' });
    t.edit(a, 1);
    a.suspend();
    t.push(10);
    const b = t.h.beginJournal({ label: 'b' });
    t.edit(b, 100);
    b.suspend();
    t.push(1000);
    expectSeen(reloadAndWalk(t.h, t.doc), t.seen);
  });

  it('a suspended journal with one inside it', () => {
    const t = open();
    const outer = t.h.beginJournal({ label: 'outer' });
    t.edit(outer, 1);
    const inner = outer.beginJournal({ label: 'inner' });
    t.edit(inner, 2);
    inner.suspend();
    outer.suspend();
    t.push(10);
    expectSeen(reloadAndWalk(t.h, t.doc), t.seen);
  });

  it('a parent undo past a suspended journal\'s edits', () => {
    const t = open();
    t.push(10);
    const j = t.h.beginJournal({ label: 'j' });
    t.edit(j, 1);
    j.suspend();
    t.undo();
    // The push stays below and its undo goes in as the write it was, so the bottom is where the document started.
    expect(reloadAndWalk(t.h, t.doc)).toEqual([1, 11, 10, 0, 10, 11, 1]);
  });

  it('a parent push that coalesces', () => {
    let at = 0;
    const doc: Doc = { v: 0 };
    const h = createHistory(doc, { coalesceWindowMs: 100, now: () => at });
    const j = h.beginJournal({ label: 'j' });
    j.applyOps([addOp(1)], '+1');
    j.suspend();
    h.applyOps([setOp(1, 11)], 'k');
    at += 1;
    h.applyOps([setOp(11, 21)], 'k');
    expect(h.undoDepth()).toBe(1);
    const values = reloadAndWalk(h, doc);
    expect(values).toEqual([21, 1, 0, 1, 21]);
  });

  it('a history limit', () => {
    const t = open({ historyLimit: 2 });
    const j = t.h.beginJournal({ label: 'j' });
    t.edit(j, 1);
    j.suspend();
    t.push(10);
    t.push(100);
    expect(reloadAndWalk(t.h, t.doc, { historyLimit: 2 }, 1)).toEqual([111, 11, 1, 11, 111]);
  });

  it('an open session', () => {
    const t = open();
    const session = t.h.beginSession();
    const j = t.h.beginJournal({ label: 'j' });
    t.edit(j, 1);
    j.suspend();
    t.push(10);
    expectSeen(reloadAndWalk(t.h, t.doc), t.seen);
    session.end();
  });

  it('keeps one entry per journal, on top, when nothing the history wrote came after it', () => {
    const t = open();
    t.push(10);
    const j = t.h.beginJournal({ label: 'j' });
    t.edit(j, 1);
    j.suspend();
    expect(t.h.serialize().undoStack.map((e) => e.label)).toEqual(['+10', 'j']);
  });

  it('leaves out what a clear took off the history', () => {
    const t = open();
    const j = t.h.beginJournal({ label: 'j' });
    t.edit(j, 1);
    j.suspend();
    t.push(10);
    t.h.clear();
    expect(t.h.serialize().undoStack.map((e) => e.label)).toEqual(['j']);
  });

  it('leaves the clock alone with nothing to stamp', () => {
    let broken = false;
    const t = open({ now: () => { if (broken) throw new Error('no clock'); return 5; } });
    t.push(1);
    broken = true;
    expect(t.h.serialize().undoStack.map((e) => e.timestamp)).toEqual([5]);
  });

  it('stamps what it saves in time order, so the restored history seeks by time', () => {
    let at = 0;
    const now = () => (at += 10);
    const t = open({ now });
    const a = t.h.beginJournal({ label: 'a' });
    t.edit(a, 1);
    a.suspend();
    const b = t.h.beginJournal({ label: 'b' });
    t.edit(b, 2);
    b.suspend();
    t.push(100);
    // Stamped after the push, but its edit came first.
    t.h.resumeJournal(b);
    b.commit();
    t.h.resumeJournal(a);
    t.edit(a, 4);
    a.suspend();
    const back: Doc = { v: t.doc.v };
    const again = createHistory(back, { rebuildOp });
    again.restore(JSON.parse(JSON.stringify(t.h.serialize())));
    expect(again.entries().undo.map((e) => [e.label, e.timestamp])).toEqual([['a', 10], ['b', 30], ['+100', 30], ['a', 50]]);
    again.goto(again.depthAt(10));
    expect(back.v).toBe(1);
    again.goto(again.depthAt(30));
    expect(back.v).toBe(103);
  });

  describe('journals that wrote by turns', () => {
    /** Two journals on `h`, `a` writing on both sides of `b`, over a kept redo entry. */
    function byTurns(options: CreateHistoryOptions = {}) {
      const t = open(options);
      t.push(1000);
      t.push(2000);
      t.undo();
      const a = t.h.beginJournal({ label: 'a' });
      t.edit(a, 1);
      a.suspend();
      const b = t.h.beginJournal({ label: 'b' });
      t.edit(b, 10);
      b.suspend();
      t.h.resumeJournal(a);
      t.edit(a, 100);
      a.suspend();
      return t;
    }

    it('are saved in the order they wrote', () => {
      const t = byTurns();
      expect(reloadAndWalk(t.h, t.doc)).toEqual([1111, 1011, 1001, 1000, 0, 1000, 1001, 1011, 1111]);
    });

    it('keep the redo stack as a branch of the entry they opened over', () => {
      const saved = byTurns({ branching: true }).h.serialize();
      expect(saved.undoStack.map((e) => e.label)).toEqual(['+1000', 'a', 'b', 'a']);
      expect(saved.branches).toMatchObject([{ at: 1, entries: [{ label: '+2000' }] }]);
    });
  });

  it('a journal canceled over the edits of one still open', () => {
    const t = open();
    t.push(1000);
    const c = t.h.beginJournal({ label: 'c' });
    t.edit(c, 10);
    c.suspend();
    const a = t.h.beginJournal({ label: 'a' });
    t.edit(a, 1);
    a.suspend();
    t.h.resumeJournal(c);
    c.cancel();
    t.seen.add(t.doc.v);
    expect(reloadAndWalk(t.h, t.doc)).toEqual([1001, 1011, 1010, 1000, 0, 1000, 1010, 1011, 1001]);
  });

  it('a branch two deep in kept branches, still selectable once restored', () => {
    const t = open({ branching: true });
    t.push(1);
    t.push(2);
    t.push(4);
    t.push(8);
    t.undo();
    t.push(16);
    t.undo();
    t.undo();
    t.push(32);
    t.undo();
    t.undo();
    const j = t.h.beginJournal({ label: 'j' });
    t.edit(j, 64);
    j.suspend();
    t.push(128);
    const back: Doc = { v: t.doc.v };
    const again = createHistory(back, { rebuildOp, branching: true });
    again.restore(JSON.parse(JSON.stringify(t.h.serialize())));
    expect(again.heldEntryIds!().size).toBe(t.h.heldEntryIds!().size + 1);
    again.goto(1);
    const select = (label: string) => again.switchBranch(again.branches().find((b) => b.label === label)!.id);
    select('+2');
    again.redo();
    select('+4');
    again.redo();
    select('+8');
    again.redo();
    expect(back.v).toBe(15);
  });

  it('a branch forking from a kept branch', () => {
    const t = open({ branching: true });
    t.push(1);
    t.push(2);
    t.push(4);
    t.undo();
    t.push(8);
    t.undo();
    t.undo();
    const j = t.h.beginJournal({ label: 'j' });
    t.edit(j, 16);
    j.suspend();
    const before = t.h.serialize().branches!.length;
    expect(before).toBe(2);
    t.push(32);
    expect(t.h.serialize().branches).toHaveLength(before);
  });

  describe('counts a committed write once', () => {
    /** Journal `a` suspended with an edit, over which `then` writes. */
    function over(then: (t: ReturnType<typeof open>) => void): void {
      const t = open();
      const a = t.h.beginJournal({ label: 'a' });
      t.edit(a, 1);
      a.suspend();
      // Checked after: the history contains a listener that throws.
      const saves: SerializedHistory[] = [];
      const at: number[] = [];
      t.h.observe((step) => {
        if (step.kind !== 'push' && step.kind !== 'coalesce') return;
        t.seen.add(t.doc.v);
        saves.push(t.h.serialize());
        at.push(t.doc.v);
      });
      then(t);
      expect(saves.length).toBeGreaterThan(0);
      saves.forEach((saved, i) => expectSeen(reloadAndWalk(saved, { v: at[i]! }), t.seen));
      expectSeen(reloadAndWalk(t.h, t.doc), t.seen);
    }

    it('in a journal, saved from its commit\'s observer and after', () => over((t) => {
      const b = t.h.beginJournal({ label: 'b' });
      t.edit(b, 10);
      b.commit();
    }));

    it('in a journal two deep', () => over((t) => {
      const b = t.h.beginJournal({ label: 'b' });
      const inner = b.beginJournal({ label: 'inner' });
      t.edit(inner, 10);
      inner.commit();
      t.edit(b, 100);
      b.commit();
    }));

    it('in a commit that folds into the entry on top', () => over((t) => {
      for (const by of [10, 100]) {
        const b = t.h.beginJournal({ label: 'b' });
        t.doc.v += by;
        b.recordEntry([addOp(by)], 'key', { coalesceKey: 'k' });
        b.commit();
      }
      expect(t.h.undoDepth()).toBe(1);
    }));

    it('in ops recorded once they had run', () => over((t) => {
      t.doc.v += 10;
      t.h.recordEntry([addOp(10)], 'ran');
    }));
  });

  it('a journal committed after writing on both sides of other edits', () => {
    const t = open();
    const b = t.h.beginJournal({ label: 'b' });
    t.edit(b, 1);
    b.suspend();
    const c = t.h.beginJournal({ label: 'c' });
    t.edit(c, 10);
    c.suspend();
    t.push(100);
    t.h.resumeJournal(c);
    t.edit(c, 1000);
    c.commit();
    reloadAndWalk(t.h, t.doc);
    t.h.resumeJournal(b);
    b.commit();
    reloadAndWalk(t.h, t.doc);
  });

  it('a journal canceled after a clear, beside one that writes later', () => {
    const t = open();
    const b = t.h.beginJournal({ label: 'b' });
    b.suspend();
    const a = t.h.beginJournal({ label: 'a' });
    t.edit(a, 10);
    t.edit(a, 20);
    t.h.clear();
    a.cancel();
    t.h.resumeJournal(b);
    t.edit(b, 1);
    b.suspend();
    t.push(2);
    expect(reloadAndWalk(t.h, t.doc)).toEqual([3, 1, 0, 1, 3]);
  });

  it('holds no write of the history\'s own under a journal that has written nothing', () => {
    const t = open({ historyLimit: 2 });
    const { log } = (t.h.beginJournal({ label: 'empty' }).suspend(), _journalAccessInternal(t.h).writes!);
    for (let i = 0; i < 50; i++) t.push(1);
    expect(log).toHaveLength(0);
    const j = t.h.beginJournal({ label: 'j' });
    t.edit(j, 1);
    j.suspend();
    t.push(1);
    expect(log).toHaveLength(2);
    t.h.resumeJournal(j);
    j.commit();
    expect(log).toHaveLength(0);
    const session = t.h.beginSession();
    t.push(1);
    expect(log).toHaveLength(1);
    session.end();
    expect(log).toHaveLength(0);
  });
});
