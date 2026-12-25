/** Leaving ops out of a finished snapshot answers what the live history's own snapshot does with them `sessionOnly`. */
import { describe, expect, it } from 'vitest';
import { createHistory, type History, type SerializedHistory, withoutSerializedOps } from './index';
import type { Op } from './op';

type Cells = Record<string, number>;

function write(key: string, from: number, to: number, coalesceKey?: string): Op {
  return {
    name: 'write',
    args: { key, from, to },
    label: `${key}=${to}`,
    ...(coalesceKey ? { coalesceKey } : {}),
    apply(a: Cells) {
      a[key] = to;
    },
    invert: () => write(key, to, from, coalesceKey),
  } as Op;
}

/** A step on something no document saves: `sessionOnly` in one twin, an ordinary named op in the other. */
type Guide = (coalesceKey?: string) => Op;
const guideOf = (session: boolean): Guide => {
  const guide: Guide = (coalesceKey) => ({
    name: 'guide',
    args: {},
    label: 'guide',
    ...(session ? { sessionOnly: true } : {}),
    ...(coalesceKey ? { coalesceKey } : {}),
    apply() {},
    invert: () => guide(coalesceKey),
  });
  return guide;
};

/** `script` run on a history whose guide steps are `sessionOnly`, and on one whose guide steps are saved. */
function twins(script: (h: History, guide: Guide, tick: (ms: number) => void) => void, branching = false) {
  const run = (session: boolean): SerializedHistory => {
    let t = 0;
    const h = createHistory({}, { branching, coalesceWindowMs: 500, now: () => t });
    script(h, guideOf(session), (ms) => {
      t += ms;
    });
    return JSON.parse(JSON.stringify(h.serialize())) as SerializedHistory;
  };
  return { session: run(true), saved: run(false) };
}

const sortedBranches = (s: SerializedHistory): SerializedHistory => ({
  ...s,
  ...(s.branches ? { branches: [...s.branches].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))) } : {}),
});

const projected = (s: SerializedHistory) =>
  sortedBranches(JSON.parse(JSON.stringify(withoutSerializedOps(s, (op) => op.name === 'guide'))) as SerializedHistory);

describe('withoutSerializedOps', () => {
  it.each<[string, Parameters<typeof twins>[0], boolean]>([
    [
      'a mixed entry',
      (h, guide) => {
        h.apply(write('x', 0, 1));
        h.applyOps([guide(), write('x', 1, 2)], 'both');
        h.apply(write('x', 2, 3));
      },
      false,
    ],
    [
      'a split entry with runs',
      (h, guide, tick) => {
        const j = h.beginJournal({ label: 'session' });
        const apply = (...ops: Op[]) => {
          tick(10);
          j.applyOps(ops, 'edit');
        };
        apply(guide('g'));
        apply(guide('g'));
        tick(1000);
        apply(write('a', 0, 1, 'a'), guide('g'), write('b', 0, 1, 'b'));
        apply(write('b', 1, 2, 'b'), write('a', 1, 2, 'a'), guide('g'));
        tick(1000);
        apply(write('a', 2, 3));
        j.commit('Edit');
      },
      false,
    ],
    [
      'a guide step on the redo stack',
      (h, guide) => {
        h.apply(write('x', 0, 1));
        h.apply(guide());
        h.apply(write('x', 1, 2));
        h.goto(0);
      },
      false,
    ],
    [
      'a branch off a guide step',
      (h, guide) => {
        h.apply(write('x', 0, 1));
        h.apply(guide());
        h.apply(write('x', 1, 2));
        h.undo();
        h.apply(write('x', 1, 3));
      },
      true,
    ],
    [
      'a branch off two guide steps in a row',
      (h, guide) => {
        h.apply(write('x', 0, 1));
        h.apply(guide());
        h.apply(guide());
        h.apply(write('x', 1, 2));
        h.undo();
        h.apply(write('x', 1, 3));
      },
      true,
    ],
    [
      'a branch off a guide step at the bottom of the stack',
      (h, guide) => {
        h.apply(guide());
        h.apply(write('x', 0, 2));
        h.undo();
        h.apply(write('x', 0, 3));
        h.goto(0);
        h.apply(write('x', 0, 4));
      },
      true,
    ],
  ])('answers what a live snapshot does for %s', (_, script, branching) => {
    const { session, saved } = twins(script, branching);
    expect(saved.undoStack.some((e) => e.forwardOps.some((o) => o.name === 'guide')) ||
      saved.redoStack.length > 0 || (saved.branches ?? []).length > 0).toBe(true);
    expect(projected(saved)).toEqual(sortedBranches(session));
  });

  it('returns a snapshot holding none of the ops as itself', () => {
    const { saved } = twins((h) => h.apply(write('x', 0, 1)));
    expect(withoutSerializedOps(saved, (op) => op.name === 'guide')).toBe(saved);
  });
});
