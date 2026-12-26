import { describe, expect, it } from 'vitest';
import { createHistory, type History } from './history';
import type { Journal } from './journal';
import type { Op } from './op';
import type { RebuildOp } from './restore';

interface Doc { x: number }

function setOp(from: number, to: number): Op {
  return { name: 'test:set', args: { from, to }, apply(a: Doc) { a.x = to; }, invert: () => setOp(to, from) } as Op;
}

const rebuildOp: RebuildOp = (name, args) => {
  if (name !== 'test:set') return null;
  const { from, to } = args as { from: number; to: number };
  return setOp(from, to);
};

/** Write `to` over the value `doc` holds, through `on`. */
const set = (on: Journal, doc: Doc, to: number): void => on.applyOps([setOp(doc.x, to)], `x${to}`);

/** Undo `h` to the bottom and redo it to the top, answering the value after each step. */
function walk(h: History, doc: Doc): number[] {
  const seen = [doc.x];
  while (h.canUndo()) { h.undo(); seen.push(doc.x); }
  while (h.canRedo()) { h.redo(); seen.push(doc.x); }
  return seen;
}

/** The two scenarios: a child writes between the outer journal's writes, or before its only one. */
const scenarios: [string, (outer: Journal, doc: Doc) => Journal][] = [
  ['child, suspend, outer', (outer, doc) => {
    const child = outer.beginJournal({ label: 'child' });
    set(child, doc, 1);
    child.suspend();
    set(outer, doc, 2);
    return child;
  }],
  ['outer, child, suspend, outer', (outer, doc) => {
    set(outer, doc, 1);
    const child = outer.beginJournal({ label: 'child' });
    set(child, doc, 2);
    child.suspend();
    set(outer, doc, 3);
    return child;
  }],
];

describe('one entry for a journal whose child wrote between its own edits', () => {
  for (const [name, build] of scenarios) {
    it(`saves its edits in the order written: ${name}`, () => {
      const doc: Doc = { x: 0 };
      const h = createHistory(doc);
      const outer = h.beginJournal({ label: 'outer' });
      build(outer, doc);
      const end = doc.x;
      const back: Doc = { x: end };
      const again = createHistory(back, { rebuildOp });
      again.restore(JSON.parse(JSON.stringify(h.serialize())));
      expect(walk(again, back)).toEqual([end, 0, end]);
    });

    it(`commits its edits in the order written: ${name}`, () => {
      const doc: Doc = { x: 0 };
      const h = createHistory(doc);
      const outer = h.beginJournal({ label: 'outer' });
      const child = build(outer, doc);
      const end = doc.x;
      outer.resumeJournal(child);
      child.commit();
      outer.commit();
      expect(walk(h, doc)).toEqual([end, 0, end]);
    });
  }

  it('keeps the stacks\' order, and an op that reported a no-op, when nothing is interleaved', () => {
    const doc: Doc = { x: 0 };
    const h = createHistory(doc);
    const outer = h.beginJournal({ label: 'outer' });
    const idle: Op = { name: 'idle', args: {}, apply: () => 'noop', invert: () => idle } as Op;
    outer.applyOps([setOp(0, 1), idle], 'x1');
    const child = outer.beginJournal({ label: 'child' });
    set(child, doc, 2);
    child.commit();
    outer.commit();
    expect(h.entries().undo).toHaveLength(1);
    expect(walk(h, doc)).toEqual([2, 0, 2]);
    const saved = h.serialize().undoStack[0]!;
    expect(saved.forwardOps.map((op) => op.name)).toEqual(['test:set', 'idle', 'test:set']);
  });
});
