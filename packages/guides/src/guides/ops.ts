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
 * leaves the commit adapter alone; with no registry name it is not kept in a
 * serialized history. Over a guide with the same id, it replaces that guide,
 * and its inverse puts it back; over an equal one it is a no-op. Taken
 * before apply, its inverse puts back the guide the store holds then.
 */
export function createAddGuideOp(store: GuideStore, guide: Guide, index?: number): Op {
  return addGuideOp(store, guide, index);
}

/** `createAddGuideOp`, whose inverse before apply is `undoes` when given: the
 *  op this add undoes, so an inverse inverted again is that op. */
function addGuideOp(store: GuideStore, guide: Guide, index?: number, undoes?: Op): Op {
  let applied = false;
  let held: Guide | undefined;
  const heldNow = (): Guide | undefined => store.getGuides().find((g) => g.id === guide.id);
  return {
    label: 'Add Guide',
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
      return prior ? createReplaceGuideOp(store, guide, prior) : createRemoveGuideOp(store, guide);
    },
  };
}

/** Put `to` in place of `from`, the guide with the same id, as an op: a
 *  guide moved, a no-op when the store already holds `to`. Once applied, its inverse puts back the guide it replaced,
 *  which a store changed since `from` was read may hold in place of `from`,
 *  and removes `to` from a store that held no guide with its id; before, it
 *  puts `from` back. */
export function createReplaceGuideOp(store: GuideStore, from: Guide, to: Guide): Op {
  let applied = false;
  let held: Guide | undefined;
  return {
    label: 'Move Guide',
    apply: () => {
      held = store.getGuides().find((g) => g.id === to.id);
      applied = true;
      if (held !== undefined && sameGuide(held, to)) return 'noop';
      store.addGuide(to);
      return undefined;
    },
    invert: () => (!applied ? createReplaceGuideOp(store, to, from) : held ? createReplaceGuideOp(store, to, held) : createRemoveGuideOp(store, to)),
  };
}

/** Remove the guide with `guide`'s id from `store` as an op, a no-op when it
 *  holds none. Once applied, its inverse adds back the guide it removed, where
 *  it stood; before, it adds `guide`. */
export function createRemoveGuideOp(store: GuideStore, guide: Guide): Op {
  let applied = false;
  let at = -1;
  let held: Guide | undefined;
  const op: Op = {
    label: 'Remove Guide',
    apply: () => {
      const list = store.getGuides();
      at = list.findIndex((g) => g.id === guide.id);
      held = list[at];
      applied = true;
      if (held === undefined) return 'noop';
      store.removeGuide(guide.id);
      return undefined;
    },
    invert: () => (!applied ? addGuideOp(store, guide, undefined, op) : held ? addGuideOp(store, held, at, op) : { label: op.label, apply: () => 'noop', invert: () => op }),
  };
  return op;
}
