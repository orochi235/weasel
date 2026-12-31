/**
 * The `operands` dep: the ids an edit acts on. Editing actions read it rather
 * than the selection, so what they act on is whatever the host supplies — the
 * selection by default, or any other list. It holds ids, not geometry, so a 3D
 * host supplies it the same way.
 */
import type { NodeId } from '@weasel-js/routing';
import { createEmitter } from '@weasel-js/registry';

/** The ids an edit acts on, and where it hands back the ids it leaves to act on next. */
export interface OperandsDep {
  /** The ids to act on now, in the provider's order. */
  get(): readonly NodeId[];
  /** Takes the ids an edit leaves behind — a duplicate's copies, a new group, none after a delete — and
   *  what an undo of the edit puts back. A selection selects them; a fixed list holds them in its place. */
  set(ids: readonly NodeId[]): void;
  /** Call `listener` whenever the ids `get` answers change, outside a render as well as in one. Returns the
   *  unsubscribe. Optional: a provider without it is read again only when its host renders. */
  subscribe?(listener: () => void): () => void;
}

/** Operands held in a list of their own, starting at `ids`: an edit acts on them, and what it hands back
 *  replaces them, telling its subscribers when that changes them. For acting on nodes no selection names. */
export function createOperandList(ids: readonly NodeId[] = []): OperandsDep {
  let held: readonly NodeId[] = [...ids];
  const changed = createEmitter();
  return {
    get: () => held,
    set: (next) => {
      if (next.length === held.length && next.every((id, i) => id === held[i])) return;
      held = [...next];
      changed.emit();
    },
    subscribe: changed.subscribe,
  };
}
