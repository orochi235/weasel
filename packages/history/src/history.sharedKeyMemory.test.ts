/** Edits that share a coalesce key are told apart by what they touch, so replay memory follows each edit through a
 *  reordered coalesce rather than its position. */
import { describe, expect, it } from 'vitest';
import { createHistory } from './history';
import type { Op, ReplayMemory } from './op';
import { pairedRun } from './runs';

type Cells = Record<string, number>;

/** Remembers that an undo left its op alone, so that the redo leaves it alone too. */
class Skipped implements ReplayMemory {
  skipped = false;
  save() { return this.skipped || undefined; }
  load(saved: unknown) { this.skipped = saved === true; }
  pass(next: ReplayMemory) { (next as Skipped).skipped = this.skipped; }
}

function rig() {
  const cells: Cells = { a: 0, b: 0 };
  const held = new Set<string>();
  const op = (id: string, from: number, to: number, memory = new Skipped(), forward = true): Op => ({
    name: 'write', args: { id, from, to }, coalesceKey: 'restyle', replayMemory: memory,
    apply() {
      if (forward ? memory.skipped : held.has(id)) {
        memory.skipped = !forward;
        return 'noop';
      }
      cells[id] = forward ? to : from;
      return undefined;
    },
    invert: () => op(id, from, to, memory, !forward),
  });
  const history = createHistory(null, { coalesceWindowMs: 500, now: () => 0 });
  return { cells, held, op, history };
}

describe('two nodes edited under one coalesce key, the second batch reordered', () => {
  it('redo leaves alone the node the undo left alone, and writes the other', () => {
    const { cells, held, op, history } = rig();
    history.applyOps([op('a', 0, 1), op('b', 0, 1)], 'restyle');
    history.applyOps([op('b', 1, 2), op('a', 1, 2)], 'restyle');
    expect(history.undoDepth()).toBe(1);
    cells.a = 7;
    held.add('a');
    history.undo();
    expect(cells).toEqual({ a: 7, b: 0 });
    history.redo();
    expect(cells).toEqual({ a: 7, b: 2 });
  });
});

describe('pairedRun', () => {
  const keyed = (name: string, args: unknown): Op => ({ name, args, coalesceKey: 'k', apply() {}, invert: () => keyed(name, args) });

  it('pairs ops under one key by the ids they touch, sure of the pairing', () => {
    const run = pairedRun([keyed('write', { id: 'b' }), keyed('write', { id: 'a' })], [keyed('write', { id: 'a' }), keyed('write', { id: 'b' })]);
    expect(run.pairs).toEqual([1, 0]);
    expect(run.repeated).toBeUndefined();
  });

  it('marks a run repeated when nothing but order tells its ops apart', () => {
    const run = pairedRun([keyed('write', { key: 'b' }), keyed('write', { key: 'a' })], [keyed('write', { key: 'a' }), keyed('write', { key: 'b' })]);
    expect(run.repeated).toBe(true);
  });
});
