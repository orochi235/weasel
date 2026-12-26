/** A step that throws partway through a coalesced run puts back only what it moved, by the run's recorded pairs. */
import { describe, expect, it } from 'vitest';
import { createHistory } from './history';
import type { Op, ReplayMemory } from './op';

type Cells = Record<string, number>;
const broken = new Set<string>();

/** A write of `to` to `key`, keyed by `key`, that throws while `key=to` is listed. */
function write(key: string, from: number, to: number): Op {
  return {
    name: 'write',
    args: { key, from, to },
    coalesceKey: key,
    apply(a: Cells) {
      if (broken.has(`${key}=${to}`)) throw new Error(`cannot write ${key}=${to}`);
      a[key] = to;
    },
    invert: () => write(key, to, from),
  } as Op;
}

describe('a failed step on an entry coalesced from [a, b, c] and then [c, b, a]', () => {
  function reordered() {
    broken.clear();
    const cells: Cells = { a: 0, b: 0, c: 0 };
    const history = createHistory(cells, { coalesceWindowMs: 500, now: () => 0 });
    history.applyOps([write('a', 0, 1), write('b', 0, 1), write('c', 0, 1)], 'move');
    history.applyOps([write('c', 1, 2), write('b', 1, 2), write('a', 1, 2)], 'move');
    history.seal();
    return { cells, history };
  }

  it('undo leaves alone the op it never reached', () => {
    const { cells, history } = reordered();
    cells.a = 9;
    broken.add('b=0');
    expect(() => history.undo()).toThrow('cannot write b=0');
    expect(cells).toEqual({ a: 9, b: 2, c: 2 });
    expect(history.undoDepth()).toBe(1);
  });

  it('redo leaves alone the op it never reached', () => {
    const { cells, history } = reordered();
    history.undo();
    cells.a = 9;
    broken.add('b=2');
    expect(() => history.redo()).toThrow('cannot write b=2');
    expect(cells).toEqual({ a: 9, b: 0, c: 0 });
    expect(history.redoDepth()).toBe(1);
  });
});

describe('a failed undo of a coalesced entry whose ops replay by remembered direction', () => {
  /** Remembers which way its op last ran; a new op has run neither way, so reads as back. */
  class Direction implements ReplayMemory {
    last: 'forward' | 'back' = 'back';
    save() { return undefined; }
    load() {}
    pass(next: ReplayMemory) { (next as Direction).last = this.last; }
  }

  /** A write that does nothing when its memory says it already ran this way. */
  function remembering(cells: Cells, key: string, from: number, to: number, memory = new Direction(), forward = true): Op {
    return {
      name: 'write', args: { key, from, to }, coalesceKey: key, replayMemory: memory,
      apply() {
        const way = forward ? 'forward' : 'back';
        if (broken.has(`${key}=${forward ? to : from}`)) throw new Error(`cannot write ${key}=${forward ? to : from}`);
        if (memory.last === way) return 'noop';
        memory.last = way;
        cells[key] = forward ? to : from;
        return undefined;
      },
      invert: () => remembering(cells, key, from, to, memory, !forward),
    };
  }

  it('hands the partner op its memory before putting the step back', () => {
    broken.clear();
    const cells: Cells = { x: 0, y: 0 };
    const history = createHistory(null, { coalesceWindowMs: 500, now: () => 0 });
    history.applyOps([remembering(cells, 'x', 0, 1), remembering(cells, 'y', 0, 1)], 'move');
    history.applyOps([remembering(cells, 'x', 1, 2), remembering(cells, 'y', 1, 2)], 'move');
    expect(cells).toEqual({ x: 2, y: 2 });
    broken.add('x=0');
    expect(() => history.undo()).toThrow('cannot write x=0');
    expect(cells).toEqual({ x: 2, y: 2 });
    broken.clear();
    history.undo();
    expect(cells).toEqual({ x: 0, y: 0 });
    history.redo();
    expect(cells).toEqual({ x: 2, y: 2 });
  });
});
