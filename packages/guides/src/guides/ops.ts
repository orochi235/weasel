import { decodeSnapshot, encodeSnapshot } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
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

/** The names guide ops carry, which {@link rebuildGuideOp} rebuilds. */
export const GUIDE_OP_NAMES = { add: 'guides.add', replace: 'guides.replace', remove: 'guides.remove' } as const;

/**
 * Add `guide` to `store` as an op, so a canvas's history undoes it. Guides
 * live outside the scene, so the op writes to the store it closes over and
 * leaves the commit adapter alone; a saved document's history leaves it out
 * (`sessionOnly`) and keeps the steps around it, since a reload has no guides. A history serialized with its
 * session-only ops kept names it, with the guide it replaced once applied, and {@link rebuildGuideOp} makes it again
 * over a live store. Over a guide with the same id, it replaces that guide,
 * and its inverse puts it back; over an equal one it is a no-op. Taken
 * before apply, its inverse puts back the guide the store holds then.
 */
export function createAddGuideOp(store: GuideStore, guide: Guide, index?: number): Op {
  return addGuideOp(store, guide, index);
}

// Every op below takes `undoes`, the op it is the inverse of, when it is one: inverted before it is applied, it
// answers that op, so an inverse inverted again is the op it undoes, with the place that op knows. Once applied, it
// inverts to what it recorded.

/** What an op rebuilt from a saved history knows of its apply: that it ran, and what it found. */
interface Applied {
  held: Guide | undefined;
  at?: number;
}

/** `createAddGuideOp`, undoing `undoes` when given; `ran`, rebuilt, says what its apply found. */
function addGuideOp(store: GuideStore, guide: Guide, index?: number, undoes?: Op, ran?: Applied): Op {
  let applied = ran !== undefined;
  let held: Guide | undefined = ran?.held;
  const heldNow = (): Guide | undefined => store.getGuides().find((g) => g.id === guide.id);
  const op: Op = {
    label: 'Add Guide',
    sessionOnly: true,
    name: GUIDE_OP_NAMES.add,
    get args() {
      return encodeSnapshot({ guide, ...(index === undefined ? {} : { index }), ...(applied && held ? { held } : {}) });
    },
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

/** `createReplaceGuideOp`, undoing `undoes` when given; `ran`, rebuilt, says what its apply found. */
function replaceGuideOp(store: GuideStore, from: Guide, to: Guide, undoes?: Op, ran?: Applied): Op {
  if (from.id !== to.id) return swapGuideOp(store, from, to, undoes);
  let applied = ran !== undefined;
  let held: Guide | undefined = ran?.held;
  const op: Op = {
    label: 'Move Guide',
    sessionOnly: true,
    name: GUIDE_OP_NAMES.replace,
    get args() {
      return encodeSnapshot({ from, to, ...(applied && held ? { held } : {}) });
    },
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

interface GuideEdit {
  id: string;
  guide?: Guide;
  index?: number;
}

type GuideEdits = readonly [GuideEdit, GuideEdit];

function swapGuideOp(store: GuideStore, from: Guide, to: Guide, undoes?: Op): Op {
  return editPairOp(store, [{ id: from.id }, { id: to.id, guide: to }], undoes, undefined, from);
}

function editPairOp(store: GuideStore, edits: GuideEdits, undoes?: Op, ran?: GuideEdits, from?: Guide): Op {
  let prior = ran;
  const op: Op = {
    label: 'Move Guide',
    sessionOnly: true,
    name: GUIDE_OP_NAMES.replace,
    get args() {
      return encodeSnapshot({ edits, ...(prior ? { prior } : {}), ...(from ? { from } : {}) });
    },
    apply: () => {
      let changed = false;
      const apply = ({ id, guide, index }: GuideEdit): GuideEdit => {
        const list = store.getGuides();
        const at = list.findIndex((g) => g.id === id);
        const held = list[at];
        if (guide ? !held || !sameGuide(held, guide) : held !== undefined) {
          changed = true;
          if (guide) store.addGuide(guide, index);
          else store.removeGuide(id);
        }
        return held ? { id, guide: held, index: at } : { id };
      };
      const first = apply(edits[0]);
      const second = apply(from && first.index !== undefined ? { ...edits[1], index: first.index } : edits[1]);
      prior = [second, first];
      return changed ? undefined : 'noop';
    },
    invert: () => {
      if (prior) return editPairOp(store, prior, op);
      if (undoes) return undoes;
      if (from && edits[1].guide) return swapGuideOp(store, edits[1].guide, from, op);
      return editPairOp(store, [edits[1], edits[0]], op);
    },
  };
  return op;
}

/** Remove the guide with `guide`'s id from `store` as an op, a no-op when it
 *  holds none. Once applied, its inverse adds back the guide it removed, where
 *  it stood; before, it adds `guide`. */
export function createRemoveGuideOp(store: GuideStore, guide: Guide): Op {
  return removeGuideOp(store, guide);
}

/** `createRemoveGuideOp`, undoing `undoes` when given; `ran`, rebuilt, says what its apply found. */
function removeGuideOp(store: GuideStore, guide: Guide, undoes?: Op, ran?: Applied): Op {
  let applied = ran !== undefined;
  let at = ran?.at ?? -1;
  let held: Guide | undefined = ran?.held;
  const op: Op = {
    label: 'Remove Guide',
    sessionOnly: true,
    name: GUIDE_OP_NAMES.remove,
    get args() {
      return encodeSnapshot({ guide, ...(applied && held ? { held, at } : {}) });
    },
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

const isGuide = (v: unknown): v is Guide => {
  if (typeof v !== 'object' || v === null) return false;
  const { id, axis, offset, span } = v as Partial<Guide>;
  return typeof id === 'string' && (axis === 'x' || axis === 'y') && Number.isFinite(offset) &&
    (span === undefined || (span !== null && typeof span.min === 'number' && typeof span.max === 'number'));
};

function isGuideEdit(value: unknown): value is GuideEdit {
  if (typeof value !== 'object' || value === null) return false;
  const { id, guide, index } = value as Partial<GuideEdit>;
  return typeof id === 'string' && (guide === undefined || (isGuide(guide) && guide.id === id)) &&
    (index === undefined || (Number.isInteger(index) && index >= 0));
}

function isGuideEdits(value: unknown): value is GuideEdits {
  return Array.isArray(value) && value.length === 2 && value.every(isGuideEdit) && value[0].id !== value[1].id;
};
const heldIn = (a: { held?: unknown }): Guide | undefined => (isGuide(a.held) ? a.held : undefined);

/**
 * The guide op a serialized history names `name` with `args`, made again over `store` as it stood once applied, or
 * null for a name that is not a guide op's or args it cannot read. For `RestoreOptions.rebuildOp`, in a history
 * serialized with its session-only ops kept, restored beside the guides it was taken with.
 */
export function rebuildGuideOp(store: GuideStore, name: string, args: unknown): Op | null {
  const decoded = decodeSnapshot(args);
  if (typeof decoded !== 'object' || decoded === null) return null;
  const a = decoded as {
    guide?: unknown; index?: unknown; from?: unknown; to?: unknown; held?: unknown; at?: unknown;
    edits?: unknown; prior?: unknown;
  };
  const ran = (at?: number): Applied => ({ held: heldIn(a), ...(at === undefined ? {} : { at }) });
  switch (name) {
    case GUIDE_OP_NAMES.add:
      if (!isGuide(a.guide)) return null;
      return addGuideOp(store, a.guide, Number.isInteger(a.index) ? a.index as number : undefined, undefined, ran());
    case GUIDE_OP_NAMES.replace:
      if (a.edits !== undefined) {
        if (!isGuideEdits(a.edits) || (a.prior !== undefined && !isGuideEdits(a.prior))) return null;
        if (a.from !== undefined && (!isGuide(a.from) || a.from.id !== a.edits[0].id)) return null;
        return editPairOp(store, a.edits, undefined, a.prior, a.from);
      }
      if (!isGuide(a.from) || !isGuide(a.to)) return null;
      return replaceGuideOp(store, a.from, a.to, undefined, a.from.id === a.to.id ? ran() : undefined);
    case GUIDE_OP_NAMES.remove:
      if (!isGuide(a.guide)) return null;
      return removeGuideOp(store, a.guide, undefined, ran(Number.isInteger(a.at) ? a.at as number : -1));
    default:
      return null;
  }
}
