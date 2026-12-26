import { describe, expect, it } from 'vitest';
import { createHistory, type CreateHistoryOptions, type History } from './history';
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
function reloadAndWalk(h: History, doc: Doc, options: CreateHistoryOptions = {}, bottom = 0): number[] {
  const back: Doc = { v: doc.v };
  const again = createHistory(back, { rebuildOp, ...options });
  again.restore(JSON.parse(JSON.stringify(h.serialize())));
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
});
