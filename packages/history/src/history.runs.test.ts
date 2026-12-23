/** An entry keeps the runs it was recorded in, so a step that throws puts back what it reached and nothing else. */
import { describe, expect, it } from 'vitest';
import { createHistory, type History, type RebuildOp, type SerializedHistory } from './history';
import type { Op, ReplayMemory } from './op';

type Cells = Record<string, number>;
interface Args { key: string; from: number; to: number }

const broken = new Set<string>();

/** A write of `to` to `key` that throws while `key=to` is listed. */
function write(key: string, from: number, to: number, coalesceKey?: string): Op {
  return {
    name: 'write',
    args: { key, from, to },
    ...(coalesceKey ? { coalesceKey } : {}),
    apply(a: Cells) {
      if (broken.has(`${key}=${to}`)) throw new Error(`cannot write ${key}=${to}`);
      a[key] = to;
    },
    invert: () => write(key, to, from, coalesceKey),
  } as Op;
}

/** Puts no coalesce key back: only recording reads one. */
const rebuildOp: RebuildOp = (name, args) => {
  const { key, from, to } = args as Args;
  return name === 'write' ? write(key, from, to) : null;
};

/** `fill` makes the entries of a journal, committed as one entry; `later` starts a new run. */
function session(start: Cells, fill: (apply: (...ops: Op[]) => void, later: () => void) => void) {
  broken.clear();
  let t = 0;
  const cells = { ...start };
  const history = createHistory(cells, { coalesceWindowMs: 500, now: () => t, rebuildOp });
  const j = history.beginJournal({ label: 'session' });
  fill((...ops) => { t += 10; j.applyOps(ops, 'edit'); }, () => { t += 1000; });
  j.commit('Edit');
  return { cells, history };
}

function reload({ cells, history }: { cells: Cells; history: History }) {
  const next = { ...cells };
  const back = createHistory(next, { rebuildOp });
  back.restore(JSON.parse(JSON.stringify(history.serialize())) as SerializedHistory);
  return { cells: next, history: back };
}

const live = (s: { cells: Cells; history: History }) => s;

describe.each([['live', live], ['restored', reload]] as const)('a failed step over an entry of several runs, %s', (_, open) => {
  /** x coalesced, z that can throw, a plain y write, then y coalesced over it. */
  const forth = () => session({ x: 0, y: 0, z: 0 }, (apply, later) => {
    apply(write('x', 0, 1, 'x'));
    apply(write('x', 1, 2, 'x'));
    later();
    apply(write('z', 0, 1));
    later();
    apply(write('y', 0, 1));
    later();
    apply(write('y', 1, 2, 'y'));
    apply(write('y', 2, 3, 'y'));
  });

  it('redo leaves alone a run it never reached', () => {
    const { cells, history } = open(forth());
    history.undo();
    broken.add('z=1');
    expect(() => history.redo()).toThrow('cannot write z=1');
    expect(cells).toEqual({ x: 0, y: 0, z: 0 });
    expect(history.redoDepth()).toBe(1);
  });

  it('undo leaves alone a run it never reached', () => {
    const { cells, history } = open(session({ x: 0, y: 0, z: 0 }, (apply, later) => {
      apply(write('y', 0, 1, 'y'));
      apply(write('y', 1, 2, 'y'));
      later();
      apply(write('y', 2, 3));
      later();
      apply(write('z', 0, 1));
      later();
      apply(write('x', 0, 1, 'x'));
      apply(write('x', 1, 2, 'x'));
    }));
    broken.add('z=0');
    expect(() => history.undo()).toThrow('cannot write z=0');
    expect(cells).toEqual({ x: 2, y: 3, z: 1 });
    expect(history.undoDepth()).toBe(1);
  });

  it('steps both ways once nothing throws', () => {
    const { cells, history } = open(forth());
    history.undo();
    expect(cells).toEqual({ x: 0, y: 0, z: 0 });
    history.redo();
    expect(cells).toEqual({ x: 2, y: 3, z: 1 });
  });

  it('pairs a run whose batches list their keys in another order', () => {
    const { cells, history } = open(session({ a: 0, b: 0 }, (apply) => {
      apply(write('a', 0, 1, 'a'), write('b', 0, 1, 'b'));
      apply(write('b', 1, 2, 'b'), write('a', 1, 2, 'a'));
    }));
    broken.add('a=0');
    expect(() => history.undo()).toThrow('cannot write a=0');
    expect(cells).toEqual({ a: 2, b: 2 });
  });
});

describe('a restored entry whose rebuild hook puts no keys back', () => {
  /** Writes whose owner remembers that an undo left one alone, so that the redo leaves it alone too. */
  function rig() {
    const cells: Cells = { x: 0, y: 0 };
    class Skipped implements ReplayMemory {
      skipped = false;
      save() { return this.skipped || undefined; }
      load(saved: unknown) { this.skipped = saved === true; }
      pass(next: Skipped) { next.skipped = this.skipped; }
    }
    const held = new Set<string>();
    const op = ({ key, from, to }: Args, coalesceKey?: string, memory = new Skipped(), forward = true): Op => ({
      name: 'write', args: { key, from, to }, ...(coalesceKey ? { coalesceKey } : {}), replayMemory: memory,
      apply() {
        if (forward ? memory.skipped : held.has(key)) {
          memory.skipped = !forward;
          return 'noop';
        }
        cells[key] = forward ? to : from;
        return undefined;
      },
      invert: () => op({ key, from, to }, coalesceKey, memory, !forward),
    });
    const history = createHistory(null, { coalesceWindowMs: 500, now: () => 0, rebuildOp: (_name, args) => op(args as Args) });
    return { cells, held, op, history };
  }

  it('still passes what an undo skipped to the redo', () => {
    const one = rig();
    one.history.applyOps([one.op({ key: 'x', from: 0, to: 1 }, 'x'), one.op({ key: 'y', from: 0, to: 1 }, 'y')], 'move');
    one.history.applyOps([one.op({ key: 'x', from: 1, to: 2 }, 'x'), one.op({ key: 'y', from: 1, to: 2 }, 'y')], 'move');

    const two = rig();
    two.history.restore(JSON.parse(JSON.stringify(one.history.serialize())) as SerializedHistory);
    Object.assign(two.cells, { x: 7, y: 2 });
    two.held.add('x');
    two.history.undo();
    expect(two.cells).toEqual({ x: 7, y: 0 });
    two.history.redo();
    expect(two.cells).toEqual({ x: 7, y: 2 });
  });
});

describe('the runs of a saved entry', () => {
  it('are left out where nothing coalesced', () => {
    const { history } = session({ x: 0 }, (apply) => apply(write('x', 0, 1)));
    expect(history.serialize().undoStack[0]).not.toHaveProperty('runs');
  });

  it('count and index only the ops saved, dropping a run of none', () => {
    const guide = (coalesceKey: string): Op => ({ sessionOnly: true, coalesceKey, apply() {}, invert: () => guide(coalesceKey) });
    const { history } = session({ a: 0, b: 0 }, (apply, later) => {
      apply(guide('g'));
      apply(guide('g'));
      later();
      apply(write('a', 0, 1, 'a'), guide('g'), write('b', 0, 1, 'b'));
      apply(write('b', 1, 2, 'b'), write('a', 1, 2, 'a'), guide('g'));
      later();
      apply(write('a', 2, 3));
    });
    const [entry] = history.serialize().undoStack;
    expect(entry!.runs).toEqual([{ forward: 2, base: 2, pairs: [1, 0] }, { forward: 1, base: 1 }]);
    const { cells, history: back } = reload({ cells: { a: 3, b: 2 }, history });
    back.undo();
    expect(cells).toEqual({ a: 0, b: 0 });
  });

  it('are not needed to restore a snapshot that predates them', () => {
    const { cells, history } = session({ x: 0 }, (apply) => {
      apply(write('x', 0, 1, 'x'));
      apply(write('x', 1, 2, 'x'));
    });
    const saved = history.serialize();
    for (const entry of saved.undoStack) delete entry.runs;
    const back = createHistory(cells, { rebuildOp });
    back.restore(saved);
    back.undo();
    expect(cells).toEqual({ x: 0 });
    back.redo();
    expect(cells).toEqual({ x: 2 });
  });

  it.each([
    ['counts short of the ops', [{ forward: 1, base: 1 }]],
    ['a pair past the run', [{ forward: 2, base: 2, pairs: [0, 2] }]],
    ['a base op paired twice', [{ forward: 2, base: 2, pairs: [0, 0] }]],
  ])('are refused with %s', (_, runs) => {
    const { history } = session({ a: 0, b: 0 }, (apply) => {
      apply(write('a', 0, 1, 'a'), write('b', 0, 1, 'b'));
      apply(write('a', 1, 2, 'a'), write('b', 1, 2, 'b'));
    });
    const saved = history.serialize();
    saved.undoStack[0]!.runs = runs;
    expect(() => createHistory({}, { rebuildOp }).restore(saved)).toThrow('malformed snapshot');
  });
});
