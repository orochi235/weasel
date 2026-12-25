import type { Op } from '@weasel-js/core';
import { sameGuide } from './sameGuide';
import type { Guide } from './types';

/** Where guide ops write: `useGuides()` is one. */
export interface GuideStore {
  /** Add `guide`, or replace the one with its id where it stands. A new
   *  guide goes in at `index` when given, else at the end. */
  addGuide(guide: Guide, index?: number): void;
  removeGuide(id: string): void;
  getGuides(): readonly Guide[];
}

/**
 * Add `guide` to `store` as an op, so a canvas's history undoes it. Guides
 * live outside the scene, so the op writes to the store it closes over and
 * leaves the commit adapter alone; a serialized history leaves it out
 * (`sessionOnly`) and keeps the steps around it. Over a guide with the same id, it replaces that guide,
 * and its inverse puts it back; over an equal one it is a no-op. Taken
 * before apply, its inverse puts back the guide the store holds then.
 */
export function createAddGuideOp(store: GuideStore, guide: Guide, index?: number): Op {
  return addGuideOp(store, guide, index);
}

// Every op below takes `undoes`, the op it is the inverse of, when it is one: inverted before it is applied, it
// answers that op, so an inverse inverted again is the op it undoes, with the place that op knows. Once applied, it
// inverts to what it recorded.

/** `createAddGuideOp`, undoing `undoes` when given. */
function addGuideOp(store: GuideStore, guide: Guide, index?: number, undoes?: Op): Op {
  let applied = false;
  let held: Guide | undefined;
  const heldNow = (): Guide | undefined => store.getGuides().find((g) => g.id === guide.id);
  const op: Op = {
    label: 'Add Guide',
    sessionOnly: true,
    apply: () => {
      held = heldNow();
      applied = true;
      if (held !== undefined && sameGuide(held, guide)) return 'noop';
      store.addGuide(guide, index);
      return undefined;
    },
    invert: () => {
      if (!applied && undoes) return undoes;
      const prior = applied ? held : heldNow();
      return prior ? replaceGuideOp(store, guide, prior, op) : removeGuideOp(store, guide, op);
    },
  };
  return op;
}

/** Put `to` in place of `from` as an op: a guide moved, a no-op when that
 *  changes nothing. With one id, `to` replaces the guide the store holds by
 *  it. With two, `from`'s guide is removed and `to` goes in where it stood, or
 *  over the guide with `to`'s id where that one stands; with no guide of
 *  `from`'s id, `to` is added. Once applied, its inverse puts back what the
 *  store held, which may differ from `from` in a store changed since `from`
 *  was read; before, it puts `from` in place of `to`. */
export function createReplaceGuideOp(store: GuideStore, from: Guide, to: Guide): Op {
  return replaceGuideOp(store, from, to);
}

/** `createReplaceGuideOp`, undoing `undoes` when given. */
function replaceGuideOp(store: GuideStore, from: Guide, to: Guide, undoes?: Op): Op {
  if (from.id !== to.id) return swapGuideOp(store, from, to, undoes);
  let applied = false;
  let held: Guide | undefined;
  const op: Op = {
    label: 'Move Guide',
    sessionOnly: true,
    apply: () => {
      held = store.getGuides().find((g) => g.id === to.id);
      applied = true;
      if (held !== undefined && sameGuide(held, to)) return 'noop';
      store.addGuide(to);
      return undefined;
    },
    invert: () => {
      if (!applied) return undoes ?? replaceGuideOp(store, to, from, op);
      return held ? replaceGuideOp(store, to, held, op) : removeGuideOp(store, to, op);
    },
  };
  return op;
}

/** `createReplaceGuideOp` between two ids: `from` removed, then `to` added in its place. */
function swapGuideOp(store: GuideStore, from: Guide, to: Guide, undoes?: Op): Op {
  let steps: [Op, Op] | null = null;
  const op: Op = {
    label: 'Move Guide',
    sessionOnly: true,
    apply: () => {
      const at = store.getGuides().findIndex((g) => g.id === from.id);
      steps = [createRemoveGuideOp(store, from), createAddGuideOp(store, to, at === -1 ? undefined : at)];
      return applyAll(steps);
    },
    invert: () => (steps ? inverseOf(steps, op) : undoes ?? replaceGuideOp(store, to, from, op)),
  };
  return op;
}

/** Apply each of `steps`: a no-op when every one is. */
function applyAll(steps: readonly Op[]): 'noop' | undefined {
  const results = steps.map((op) => op.apply(null));
  return results.every((r) => r === 'noop') ? 'noop' : undefined;
}

/** The op undoing applied `steps`, last first, which is `undoes`'s inverse. */
function inverseOf(steps: readonly Op[], undoes: Op): Op {
  const undo = steps.map((s) => s.invert()).reverse();
  let applied = false;
  const op: Op = {
    label: 'Move Guide',
    sessionOnly: true,
    apply: () => { applied = true; return applyAll(undo); },
    invert: () => (applied ? inverseOf(undo, op) : undoes),
  };
  return op;
}

/** Remove the guide with `guide`'s id from `store` as an op, a no-op when it
 *  holds none. Once applied, its inverse adds back the guide it removed, where
 *  it stood; before, it adds `guide`. */
export function createRemoveGuideOp(store: GuideStore, guide: Guide): Op {
  return removeGuideOp(store, guide);
}

/** `createRemoveGuideOp`, undoing `undoes` when given. */
function removeGuideOp(store: GuideStore, guide: Guide, undoes?: Op): Op {
  let applied = false;
  let at = -1;
  let held: Guide | undefined;
  const op: Op = {
    label: 'Remove Guide',
    sessionOnly: true,
    apply: () => {
      const list = store.getGuides();
      at = list.findIndex((g) => g.id === guide.id);
      held = list[at];
      applied = true;
      if (held === undefined) return 'noop';
      store.removeGuide(guide.id);
      return undefined;
    },
    invert: () => {
      if (!applied) return undoes ?? addGuideOp(store, guide, undefined, op);
      return held ? addGuideOp(store, held, at, op) : { label: op.label, sessionOnly: true, apply: () => 'noop', invert: () => op };
    },
  };
  return op;
}
