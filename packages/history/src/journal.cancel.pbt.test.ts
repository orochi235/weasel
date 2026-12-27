/**
 * Property test of canceling a journal: random edits, steps and lifecycle calls over journals nested in one another,
 * then a cancel of the outermost, which must leave the adapter as that journal found it. A cancel an op throws out of
 * must leave everything as it was.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createHistory, _journalAccessInternal, type History } from './history';
import type { Journal } from './journal';
import type { Op } from './op';

const DEEP = Number(globalThis.process?.env?.WEASEL_PBT_RUNS);
const RUNS = Number.isSafeInteger(DEEP) && DEEP > 300 ? { numRuns: DEEP, seed: (Math.random() * 2 ** 32) | 0 } : { numRuns: 300 };
const KEYS = ['a', 'b', 'c'] as const;
type Key = (typeof KEYS)[number];

interface Board { cells: Record<Key, number>; sum: number; fuse: number }

function spend(board: Board): void {
  if (board.fuse-- === 0) throw new Error('fuse');
}

/** Sets a cell, reporting a no-op when it already holds the value. */
function set(key: Key, from: number, to: number, keyed: boolean): Op {
  return {
    args: { key, from, to },
    ...(keyed ? { coalesceKey: key } : {}),
    apply(a) {
      const board = a as Board;
      spend(board);
      if (board.cells[key] === to) return 'noop';
      board.cells[key] = to;
      return undefined;
    },
    invert: () => set(key, to, from, keyed),
  };
}

function add(by: number): Op {
  return { apply(a) { spend(a as Board); (a as Board).sum += by; }, invert: () => add(-by) };
}

const KINDS = ['edit', 'edit', 'drag', 'drag', 'add', 'record', 'undo', 'undo', 'redo', 'dropRedo', 'seal', 'suspend', 'resume', 'open', 'commit', 'cancel'] as const;
interface Act { kind: (typeof KINDS)[number]; writes: { key: Key; to: number }[]; pick: number }

const acts = fc.array(fc.record({
  kind: fc.constantFrom(...KINDS),
  writes: fc.uniqueArray(fc.record({ key: fc.constantFrom(...KEYS), to: fc.integer({ min: 0, max: 3 }) }), { minLength: 1, maxLength: 3, selector: (w) => w.key }),
  pick: fc.nat({ max: 5 }),
}), { minLength: 5, maxLength: 50, size: 'max' });

const tally = new Map<string, number>();

/** The value the last write to `key` still in the log replaced, read from the log of the session `rig` opens. */
function replacedLast(history: History, key: Key): number | undefined {
  const log = _journalAccessInternal(history).writes!.log;
  const of = (op: Op) => op.args as { key: Key; from: number; to: number } | undefined;
  for (let i = log.length - 1; i >= 0; i--) {
    const { runs, back } = log[i]!;
    if (back) {
      // An undo applies the base half inverted, last run first: its last write to the key is the first op naming it.
      // A coalesced run's undo replaces what its forward half wrote.
      for (const run of runs) {
        const op = run.forwardOps.find((o) => of(o)?.key === key);
        if (op) return of(op)!.to;
      }
      continue;
    }
    for (const run of [...runs].reverse()) {
      const half = run.forwardOps === run.baseOps ? [...run.forwardOps].reverse() : run.baseOps;
      const op = half.find((o) => of(o)?.key === key);
      if (op) return of(op)!.from;
    }
  }
  return undefined;
}

function rig() {
  const board: Board = { cells: { a: 0, b: 1, c: 2 }, sum: 0, fuse: -1 };
  const history: History = createHistory(board, { coalesceWindowMs: 100, now: () => 0 });
  // Open around the journals, so the log they write is the history's own to read.
  history.beginSession();
  const outer = history.beginJournal({ label: 'outer' });
  /** Every journal opened, with the one around it. */
  const around = new Map<Journal, Journal | null>([[outer, null]]);
  const closed = new Set<Journal>();
  const inside = (j: Journal) => [...around].filter(([child, by]) => by === j && !closed.has(child)).map(([child]) => child);

  function run({ kind, writes, pick }: Act): boolean {
    const j = history.activeJournal!()!;
    const ops = () => writes.map(({ key, to }) => set(key, board.cells[key], to, kind === 'drag'));
    switch (kind) {
      case 'edit':
      case 'drag': j.applyOps(ops(), kind); return true;
      case 'add': j.applyOps([add(pick + 1)], kind); return true;
      case 'record': {
        const ran = ops().slice(0, 1);
        if (board.cells[writes[0]!.key] === writes[0]!.to) return false;
        for (const op of ran) op.apply(board);
        j.recordEntry(ran, kind, pick % 2 ? { coalesceKey: 'k' } : {});
        return true;
      }
      case 'undo':
      case 'redo':
      case 'dropRedo': {
        if (kind === 'undo' ? !j.canUndo() : !j.canRedo()) return false;
        j[kind]();
        return true;
      }
      case 'seal': j.seal(); return true;
      case 'open': {
        around.set(j.beginJournal({ label: 'child' }), j);
        return true;
      }
      case 'resume': {
        const suspended = inside(j);
        if (suspended.length === 0) return false;
        history.resumeJournal(suspended[pick % suspended.length]!);
        return true;
      }
      default: {
        if (j === outer || (kind === 'commit' && inside(j).length > 0)) return false;
        j[kind]();
        if (kind !== 'suspend') closed.add(j);
        return true;
      }
    }
  }
  const state = () => ({
    cells: { ...board.cells }, sum: board.sum, active: history.activeJournal!(),
    journals: [...around.keys()].map((j) => [j.isActive(), j.entries().undo.map((e) => e.id), j.entries().redo.map((e) => e.id)]),
  });
  return {
    board, history, outer, around, state,
    perform(all: readonly Act[]) {
      for (const act of all) if (run(act)) tally.set(act.kind, (tally.get(act.kind) ?? 0) + 1);
    },
  };
}

function expectCanceled({ board, history, around }: ReturnType<typeof rig>): void {
  expect(board).toMatchObject({ cells: { a: 0, b: 1, c: 2 }, sum: 0 });
  expect([...around.keys()].some((j) => j.isActive())).toBe(false);
  expect(history.activeJournal!()).toBeNull();
}

describe('Journal.cancel, property', () => {
  it('leaves the adapter as the journal found it', async () => {
    await fc.assert(fc.property(acts, (all) => {
      const r = rig();
      r.perform(all);
      r.outer.cancel();
      expectCanceled(r);
    }), RUNS);
    for (const kind of KINDS) expect(tally.get(kind) ?? 0, `${kind} ran ${JSON.stringify([...tally])}`).toBeGreaterThan(RUNS.numRuns / 20);
  });

  it('leaves everything as it was when an op throws after the host set a cell back', async () => {
    await fc.assert(fc.property(acts, fc.nat({ max: 20 }), fc.constantFrom(...KEYS), (all, fuse, key) => {
      const r = rig();
      r.perform(all);
      const back = replacedLast(r.history, key);
      // A write from outside the history, returning the cell to what its last logged write replaced.
      if (back !== undefined) r.board.cells[key] = back;
      const before = r.state();
      r.board.fuse = fuse;
      let threw = false;
      try {
        r.outer.cancel();
      } catch {
        threw = true;
      }
      r.board.fuse = -1;
      if (threw) expect(r.state()).toEqual(before);
    }), RUNS);
  });

  it('leaves everything as it was when an op throws, and can be tried again', async () => {
    await fc.assert(fc.property(acts, fc.nat({ max: 20 }), (all, fuse) => {
      const r = rig();
      r.perform(all);
      const before = r.state();
      r.board.fuse = fuse;
      let threw = false;
      try {
        r.outer.cancel();
      } catch {
        threw = true;
      }
      r.board.fuse = -1;
      if (threw) {
        expect(r.state()).toEqual(before);
        r.outer.cancel();
      }
      expectCanceled(r);
    }), RUNS);
  });
});
