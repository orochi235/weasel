/** What an op's owner remembers between replays: carried to the other half of a coalesced entry, and through a save. */
import { describe, expect, it } from 'vitest';
import { createHistory, type RebuildOp, type SerializedHistory } from './history';
import type { Op, ReplayMemory } from './op';

interface Args { key: string; from: number; to: number }

/** Keyed writes to a board whose owner remembers, per op, how many times it has replayed. */
function rig(remembers = true) {
  const board: Record<string, number> = {};
  const passes: string[] = [];
  const loads: unknown[] = [];
  class Count implements ReplayMemory {
    n: number | undefined;
    constructor(readonly of: Args) {}
    save() { return this.n; }
    load(saved: unknown) {
      loads.push(saved);
      if (typeof saved === 'number') this.n = saved;
    }
    pass(next: Count) {
      passes.push(`${nameOf(this.of)} -> ${nameOf(next.of)}`);
      next.n = this.n;
    }
  }
  const nameOf = (a: Args): string => `${a.key}${a.from}>${a.to}`;
  const write = (args: Args, forward = true, count = new Count(args)): Op => ({
    name: forward ? 'write' : 'unwrite',
    args,
    coalesceKey: args.key,
    ...(remembers ? { replayMemory: count } : {}),
    apply: () => {
      board[args.key] = forward ? args.to : args.from;
      count.n = (count.n ?? 0) + 1;
    },
    invert: () => write(args, !forward, count),
  });
  const rebuildOp: RebuildOp = (name, args) => (name === 'write' ? write(args as Args) : null);
  const history = createHistory(undefined, { coalesceWindowMs: 1000, now: () => 0, rebuildOp });
  return { board, passes, loads, write, history };
}

const viaJson = (h: SerializedHistory) => JSON.parse(JSON.stringify(h)) as SerializedHistory;

describe('replayMemory', () => {
  it('passes from the half a step ran to the op that stands for the same edit in the other', () => {
    const { history, write, passes } = rig();
    history.applyOps([write({ key: 'a', from: 0, to: 1 }), write({ key: 'b', from: 0, to: 5 })], 'drag');
    history.applyOps([write({ key: 'b', from: 5, to: 6 }), write({ key: 'a', from: 1, to: 2 })], 'drag');
    expect(history.undoDepth()).toBe(1);
    history.undo();
    expect(passes.sort()).toEqual(['a0>1 -> a1>2', 'b0>5 -> b5>6']);
    passes.length = 0;
    history.redo();
    expect(passes.sort()).toEqual(['a1>2 -> a0>1', 'b5>6 -> b0>5']);
  });

  it('pairs a repeated key in order, as two entries a journal committed as one hold it', () => {
    const { history, write, passes } = rig();
    const journal = history.beginJournal({ label: 'session' });
    journal.applyOps([write({ key: 'a', from: 0, to: 1 })], 'one');
    journal.applyOps([write({ key: 'a', from: 1, to: 2 })], 'one');
    journal.seal();
    journal.applyOps([write({ key: 'a', from: 2, to: 3 })], 'two');
    journal.applyOps([write({ key: 'a', from: 3, to: 4 })], 'two');
    journal.commit();
    history.undo();
    expect(passes).toEqual(['a0>1 -> a1>2', 'a2>3 -> a3>4']);
  });

  it('passes nothing within an entry nothing coalesced into', () => {
    const { history, write, passes } = rig();
    history.apply(write({ key: 'a', from: 0, to: 1 }));
    history.undo();
    history.redo();
    expect(passes).toEqual([]);
  });

  it('saves beside each op and hands it back once the snapshot has rebuilt', () => {
    const one = rig();
    one.history.apply(one.write({ key: 'a', from: 0, to: 1 }));
    one.history.undo();
    const saved = viaJson(one.history.serialize());
    expect(saved.redoStack[0]!.forwardOps).toEqual([{ name: 'write', args: { key: 'a', from: 0, to: 1 }, state: 2 }]);

    const two = rig();
    two.history.restore(saved);
    expect(two.loads).toEqual([2]);
    expect(two.history.serialize().redoStack).toEqual(saved.redoStack);
  });

  it('tells the owner of an op saved without any, and of nothing in a refused restore', () => {
    const { history, loads } = rig();
    const entry = (ops: { name: string; args: unknown }[]) => ({ id: 1, label: 'x', forwardOps: ops, baseOps: ops });
    const snapshot = (ops: { name: string; args: unknown }[]): SerializedHistory =>
      ({ version: 1, undoStack: [entry(ops)], redoStack: [], nextEntryId: 2, droppedEntries: 0 });
    const known = { name: 'write', args: { key: 'a', from: 0, to: 1 } };
    expect(() => history.restore(snapshot([known, { name: 'unheard', args: null }]))).toThrow('unheard');
    expect(loads).toEqual([]);
    history.restore(snapshot([known]));
    expect(loads).toEqual([undefined]);
  });

  it('keeps what a placeholder was saved with, for a reader that knows the op', () => {
    const { history } = rig();
    const op = { name: 'unheard', args: { n: 1 }, state: { kept: true } };
    history.restore({
      version: 1, undoStack: [{ id: 1, label: 'x', forwardOps: [op], baseOps: [op] }], redoStack: [], nextEntryId: 2, droppedEntries: 0,
    }, { recovery: 'best-effort' });
    expect(history.serialize().undoStack[0]!.forwardOps).toEqual([op]);
  });

  it('adds nothing to an op without one', () => {
    const { history, write } = rig(false);
    history.apply(write({ key: 'a', from: 0, to: 1 }));
    expect(history.serialize().undoStack[0]!.forwardOps).toEqual([{ name: 'write', args: { key: 'a', from: 0, to: 1 } }]);
  });
});

it.each(['undo', 'redo', 'goto'] as const)('reports the move when replay memory throws during %s', (kind) => {
  const { history, board, write } = rig();
  const first = write({ key: 'x', from: 0, to: 1 });
  const last = write({ key: 'x', from: 1, to: 2 });
  history.applyOps([first], 'write');
  history.applyOps([last], 'write');
  if (kind === 'redo') history.undo();
  const source = kind === 'redo' ? last : first;
  source.replayMemory!.pass = () => { throw new Error('handoff'); };
  const steps: string[] = [];
  history.observe((step) => steps.push(step.kind));
  expect(() => kind === 'goto' ? history.goto(0) : history[kind]()).toThrow('handoff');
  expect(board.x).toBe(kind === 'redo' ? 2 : 0);
  expect(history.undoDepth()).toBe(kind === 'redo' ? 1 : 0);
  expect(steps).toEqual([kind]);
});

describe('ReplayMemory.continues', () => {
  const keyed = (thing: string): Op => {
    const replayMemory = { thing, save: () => undefined, load() {}, pass() {}, continues: (e: ReplayMemory) => (e as unknown as { thing: string }).thing === thing };
    const op: Op = { coalesceKey: 'k', replayMemory, apply() {}, invert: () => op };
    return op;
  };
  const depthAfter = (...batches: Op[][]): number => {
    const history = createHistory(undefined, { coalesceWindowMs: 1000, now: () => 0 });
    for (const ops of batches) history.applyOps(ops, 'drag');
    return history.undoDepth();
  };

  it('keeps an op of another thing under the same key an entry of its own', () => {
    expect(depthAfter([keyed('one')], [keyed('one')])).toBe(1);
    expect(depthAfter([keyed('one')], [keyed('two')])).toBe(2);
  });

  it('does so when the entry or the push itself mixes the two', () => {
    expect(depthAfter([keyed('one'), keyed('two')], [keyed('one'), keyed('two')])).toBe(2);
    expect(depthAfter([keyed('one'), keyed('one')], [keyed('one'), keyed('two')])).toBe(2);
  });
});
