import { createEmitter, createKeyedEmitter } from '../signals/emitter';
import type { Reflection, Registrant } from './reflectable';

/** The registrations of one value under an id. A replacement makes a new one, so a release knows its own by identity. */
export interface Holding {
  count: number;
}

/** Registrations of a value a child's parent already resolves the id to, which the child holds without a copy. */
export interface Lean<V> {
  readonly holding: Holding;
  value: V;
  live?: Registrant<V>;
  readonly source: string | undefined;
  /** Where the id stood when the hold began, so taking it over keeps its place. */
  readonly order: number;
  /** Set once the parent has resolved the id to a different value, which ends the hold even if this one comes back. */
  displaced?: boolean;
  /** Present from the child taking the id over until the end of that tick, while the parent may still take it back:
   *  the value the child's copy holds. */
  taken?: { value: V } | undefined;
}

/** What a child does with a hold whose id its parent drops. */
interface Takeover<V> {
  /** Runs `fn` so the child announces everything it does to its own store once. */
  batch(fn: () => void): void;
  /** Copies the hold into the child's own store. */
  take(id: string, lean: Lean<V>): void;
  /** Removes the copy `take` made. */
  untake(id: string, lean: Lean<V>): void;
}

/** Calls `fn` after each write that may change what a registry resolves `id` to, and before any listener hears of it. */
export type Watch = (id: string, fn: () => void) => () => void;

/** A registry's own {@link Watch}, passing on its parent's too, and the `wrote` its writes call. */
export function createWatch(upstream: Watch | undefined) {
  const byId = createKeyedEmitter<string>();
  const every = createEmitter();
  const watch: Watch = (id, fn) => {
    const offs = [upstream?.(id, fn), byId.subscribe(id, fn), every.subscribe(fn)];
    return () => { for (const off of offs) off?.(); };
  };
  return {
    watch,
    wrote(id: string): void { byId.emit(id); },
    wroteAll(): void { every.emit(); },
  };
}

/**
 * A child's holds through its parent. A hold ends when the parent resolves its id to a different value. When the parent
 * drops the id, the child takes it over, and gives it back if the parent registers it again within the tick.
 *
 * `settle` does that to the child's store. What the child answers never waits for it: every read goes by `isLive` and
 * the parent, so settling changes nothing a reader sees, and an earlier listener of the parent reads the same as a later one.
 */
export function createLeans<V>(
  parent: Reflection<V>, same: (a: V, b: V) => boolean, watchParent: Watch | undefined, { batch, take, untake }: Takeover<V>,
) {
  const leans = new Map<string, Lean<V>>();
  const unwatch = new WeakMap<Lean<V>, () => void>();
  let off: (() => void) | null = null;

  /** Compare the hold with what the parent resolves now. A parent another module made has no `watchParent`, so a value it
   *  replaced and put back between two looks goes unseen. */
  const look = (id: string, lean: Lean<V>): void => {
    if (lean.displaced) return;
    const theirs = parent.get(id);
    if (theirs === undefined || Object.is(theirs, lean.value)) return;
    if (same(theirs, lean.value)) {
      lean.value = theirs;
      delete lean.live;
    } else lean.displaced = true;
  };
  const isLive = (id: string, lean: Lean<V>): boolean => {
    look(id, lean);
    return !lean.displaced;
  };
  const drop = (id: string): void => {
    const lean = leans.get(id);
    if (!lean) return;
    leans.delete(id);
    unwatch.get(lean)?.();
    if (leans.size > 0) return;
    off?.();
    off = null;
  };
  const settleOne = (id: string, lean: Lean<V>): void => {
    const live = isLive(id, lean);
    if (live && parent.get(id) === undefined) {
      if (lean.taken) {
        // An equivalent value the parent registered and dropped again since the copy was made is the identity to keep.
        if (Object.is(lean.taken.value, lean.value)) return;
        lean.taken.value = lean.value;
        take(id, lean);
        return;
      }
      const window = (lean.taken = { value: lean.value });
      take(id, lean);
      queueMicrotask(() => {
        if (leans.get(id) !== lean || lean.taken !== window) return;
        settle(id);
        if (leans.get(id) === lean && lean.taken === window) drop(id);
      });
      return;
    }
    const copied = lean.taken !== undefined;
    lean.taken = undefined;
    if (!live) drop(id);
    if (copied) untake(id, lean);
  };
  /** Bring the child's store up to what the parent resolves now, for `only` or for every hold. */
  const settle = (only?: string): void => {
    if (only !== undefined && !leans.has(only)) return;
    batch(() => {
      for (const [id, lean] of leans) if (only === undefined || id === only) settleOne(id, lean);
    });
  };

  return {
    get: (id: string): Lean<V> | undefined => leans.get(id),
    all: (): ReadonlyMap<string, Lean<V>> => leans,
    isLive,
    settle,
    add(id: string, lean: Lean<V>): void {
      leans.set(id, lean);
      if (watchParent) unwatch.set(lean, watchParent(id, () => { look(id, lean); }));
      off ??= parent.subscribe(() => { settle(); });
    },
    drop,
    /** Answers whether there was a hold to end. */
    clear(): boolean {
      const had = leans.size > 0;
      for (const id of [...leans.keys()]) drop(id);
      return had;
    },
  };
}

export type Leans<V> = ReturnType<typeof createLeans<V>>;
