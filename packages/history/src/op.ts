/**
 * What an op's owner remembers of it from one replay to the next, such as that an undo left it alone and the redo
 * must too. A history never reads it: it keeps the memory with the op, through a save and a coalesce. An op and its
 * inverse share one.
 */
export interface ReplayMemory {
  /** What to save with the op, as serializable as its `args`; undefined for nothing. */
  save(): unknown;
  /** Take back what `save` answered for the op this one was rebuilt from: undefined when it answered nothing, or the
   *  snapshot predates it. Called once the whole snapshot has rebuilt, so never for a refused one. */
  load(saved: unknown): void;
  /** The op has just been stepped over, and the step back over the same edit runs the op `next` belongs to in its
   *  place: the two halves of a coalesced entry hold different ops for one edit. */
  pass(next: ReplayMemory): void;
  /** Whether this op edits what `earlier`'s op does, asked of two ops that share a coalesce key once both have applied:
   *  false keeps this op's push an entry of its own. Without it the shared key is answer enough. */
  continues?(earlier: ReplayMemory): boolean;
}

/**
 * An invertible mutation. Applied via an adapter; produces an inverse op
 * that, when applied to the same adapter, undoes the original.
 *
 * Adapters are intentionally typed loosely here so different op types can
 * require different adapter capabilities. Each op is responsible for
 * narrowing the adapter via the methods it calls.
 *
 * **Rollback contract.** An `apply` either completes or throws having
 * changed nothing. When one throws, the history takes back the ops before it
 * in the step (inverting them, newest first), leaves the entry on the stack
 * it was on, and rethrows; it cannot take back a partial write by the op
 * that threw. A scene also reverts its own node writes, the throwing op's
 * included, so the contract binds an op writing anywhere else.
 */
export interface Op {
  /** Apply the mutation. Return `false` (or `'noop'`) to signal that
   *  nothing changed — the history layer then skips pushing an undo
   *  entry for the batch when *every* op reports no-op. Returning
   *  `undefined`/`void` means "mutated". */
  apply(adapter: unknown): void | boolean | 'noop';
  invert(): Op;
  /** Leave this op out of the recorded entry when its first apply reports a
   *  no-op. For an op an owner appends to every edit in case it is needed:
   *  left in, it would stop the edit coalescing with one that needed none. */
  elideNoop?: boolean;
  /** This op changes only what no document saves, such as a placed guide or a layer list's order, and no other
   *  op's effect depends on it. `History.serialize` leaves it out and keeps the entries on either side, where an
   *  op it merely cannot name cuts the snapshot. Its inverse carries the flag too. */
  sessionOnly?: boolean;
  /** What the entry records in this op's place once it has applied: the ops
   *  that replay what it did. For an op whose effect is decided as it runs,
   *  so that undo and redo return to what it wrote rather than working it out
   *  again. Read once, after the batch's first apply; never on a replay. */
  caused?(): Op[];
  /** For an op handed to a scene that writes scene state and state elsewhere: the op for the part elsewhere, as this
   *  apply left it, or undefined when it changed nothing there. A scene records its own writes in the op's place, so
   *  the entry holds this beside them, and a failed batch takes both back; an op without it writes the scene or
   *  somewhere else, not both. Read once, after the first apply. It writes no scene state itself. An op with `caused`
   *  names its outside part there instead. */
  external?(): Op | undefined;
  /** What the op's owner remembers of it between replays. Its inverse, and any wrapper of either, carries the same. */
  replayMemory?: ReplayMemory | undefined;
  label?: string;
  /** Lets a batch merge into the entry above it inside `coalesceWindowMs`. The merged entry keeps
   *  only the first batch to undo and the latest to redo, so a keyed op must write an absolute
   *  value (move to x, not by dx); a relative edit records each batch under `recordEntry`'s key. */
  coalesceKey?: string;
  /** Stable factory name for op-registry lookup. Kit-emitted ops always
   *  set this; consumer ops without a name can't round-trip through
   *  `History.serialize()` and are dropped from persisted snapshots, along
   *  with the entries only reached across them (see `sessionOnly`). */
  name?: string;
  /** Serializable args (JSON / structured-clone-safe) that, paired with
   *  `name`, reconstruct the op through the history's `rebuildOp`. */
  args?: unknown;
}
