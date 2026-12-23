import { createExtensionChanges } from './extensionChanges';
import { createReflectable, type Reflectable, type ReflectedEntry, type Reflection, type Registrant } from './reflectable';

/** Options for {@link ExtensionRegistry.register}. */
export interface ExtensionRegisterOptions {
  /** Put `value` in place of a different one the id resolves to, here or in a parent, instead of
   *  throwing. Registrations of the value it displaces stop holding the id. */
  replace?: boolean;
  /** Who registered this — `'kit'`, a package, a plugin id. Reported, never interpreted. */
  source?: string;
}

/**
 * A host's table of extensions by id: op factories, shader sources. Every one follows the same
 * rules, so a host can reason about any of them the same way:
 *
 * - **Idempotent.** Registering the value an id already resolves to is no change; each such call
 *   returns its own release, and the id stays until every one of them has run. In a child, a value
 *   the id resolves to through the parent is held there: it follows a replacement in the parent, and
 *   if the parent drops the id the child takes it over.
 * - **Explicit replacement.** Registering a different value under a taken id throws
 *   {@link ExtensionConflictError}, in development and production alike, unless the call passes
 *   `replace: true`.
 * - **Disposal.** `register` returns the release. A release after a replacement, or a second call
 *   of one, does nothing.
 * - **Scoped.** A registry made with a `parent` resolves its own ids first and then the parent's.
 *   Hosts that should not see each other's extensions each make their own; hosts that should share
 *   them hold one registry, or children of one. A parent never sees its children, so its own
 *   registration is never refused for an id a child holds: the child's value goes on shadowing it.
 *
 * The registry is itself a {@link Reflection} over every id it resolves, its parent's included.
 */
export interface ExtensionRegistry<V> extends Reflection<V> {
  /** Register `value` under `id` and return its release. Throws a `TypeError` for an undefined `value`. */
  register(id: string, value: V, options?: ExtensionRegisterOptions): () => void;
  /** The registry this one falls back to, or null. */
  readonly parent: ExtensionRegistry<V> | null;
  /** This registry's own ids, without its parent's. */
  readonly own: Reflection<V>;
  /** Drop every registration this registry holds itself; outstanding releases do nothing after. */
  clear(): void;
}

/** Options for {@link createExtensionRegistry}. */
export interface ExtensionRegistryOptions<V> {
  /** What the registry holds, for error messages and its reflection's `name`: `'op factory'`, `'shader program'`. */
  kind: string;
  /** Resolved second, for every id this registry does not hold itself. */
  parent?: ExtensionRegistry<V> | null;
  /** Whether two values are the same registration. Defaults to `Object.is`. */
  same?: (a: V, b: V) => boolean;
}

/** A registration that would have put a different value under a taken id without `replace`. */
export class ExtensionConflictError extends Error {
  constructor(readonly kind: string, readonly id: string) {
    super(`${kind} "${id}" is already registered with a different value; pass \`replace: true\` to replace it`);
    this.name = 'ExtensionConflictError';
  }
}

/** Counts registrations across every registry, so a child can order its ids among its parent's. */
let nextOrder = 0;
/** What a child reads of a parent made with {@link createExtensionRegistry}, which a parent another module made lacks. */
interface Internals {
  /** When the registry first held an id, here or in a parent. */
  orderOf(id: string): number | undefined;
  /** Orders any id registered so far with the nearest parent another module made, which is seen only when looked at. */
  refreshOrder(): void;
}
const internalsOf = new WeakMap<object, Internals>();

interface Holding {
  /** Identifies the registration a release belongs to; a replacement makes a new one. */
  token: object;
  count: number;
}

/** Registrations of a value a child's parent already resolves the id to, which the child holds without a copy. */
interface Lean<V> {
  holding: Holding;
  value: V;
  live?: Registrant<V>;
  source: string | undefined;
  /** Where the id stood when the hold began, so taking it over keeps its place. */
  order: number;
}

function updateLean<V>(lean: Lean<V>, value: V): void {
  if (Object.is(lean.value, value)) return;
  lean.value = value;
  delete lean.live;
}

/** What a child does with a hold whose id its parent drops: `take` copies it into the child's own store,
 *  `holds` answers whether that copy is still there, and `untake` removes it again. */
interface Takeover<V> {
  /** Runs `fn` so the child announces the takeovers it makes once, after every hold is settled. */
  batch(fn: () => void): void;
  take(id: string, lean: Lean<V>): void;
  holds(id: string, lean: Lean<V>): boolean;
  untake(id: string, lean: Lean<V>): void;
}

/** A child's holds through its parent. It hears the parent while it holds any: one the parent replaces with a
 *  different value is dropped, and one whose id the parent drops is taken over. The child also calls `settle`
 *  before notifying its own listeners of the parent, so none of them reads a held id as gone. */
function createLeans<V>(parent: ExtensionRegistry<V>, same: (a: V, b: V) => boolean, { batch, take, holds, untake }: Takeover<V>) {
  const leans = new Map<string, Lean<V>>();
  let off: (() => void) | null = null;
  const stop = (): void => {
    if (leans.size > 0 || !off) return;
    off();
    off = null;
  };
  const settle = (): void => {
    batch(() => {
      for (const [id, lean] of leans) {
        const theirs = parent.get(id);
        if (theirs !== undefined && same(theirs, lean.value)) {
          updateLean(lean, theirs);
          continue;
        }
        leans.delete(id);
        if (theirs === undefined) {
          take(id, lean);
          queueMicrotask(() => { relean(id, lean); });
        }
      }
      stop();
    });
  };
  /** A parent's release and re-register in one tick is no drop, as its own store keeps the id's place: the hold
   *  goes on through the parent, or ends as a replacement's would when the parent took a different value. */
  const relean = (id: string, lean: Lean<V>): void => {
    const theirs = parent.get(id);
    if (theirs === undefined || !holds(id, lean)) return;
    // Restored before `untake` notifies, so a listener releasing the hold then finds it.
    if (same(theirs, lean.value)) {
      updateLean(lean, theirs);
      leans.set(id, lean);
      off ??= parent.subscribe(settle);
    }
    untake(id, lean);
  };
  return {
    get: (id: string): Lean<V> | undefined => leans.get(id),
    /** Every hold, including one whose id the parent dropped and `settle` has not taken over yet. */
    all: (): ReadonlyMap<string, Lean<V>> => leans,
    settle,
    currentHolding(id: string): Holding | undefined {
      const lean = leans.get(id);
      if (!lean) return undefined;
      const theirs = parent.get(id);
      return theirs === undefined || same(theirs, lean.value) ? lean.holding : undefined;
    },
    add(id: string, lean: Lean<V>): void {
      leans.set(id, lean);
      off ??= parent.subscribe(settle);
    },
    drop(id: string): void {
      leans.delete(id);
      stop();
    },
    /** Answers whether there was a hold to end. */
    clear(): boolean {
      const had = leans.size > 0;
      leans.clear();
      stop();
      return had;
    },
  };
}

/** Remove the own copy a takeover made of the registration `holding`, if it is still the one `id` holds. */
function untake<V>(
  store: Reflectable<V>, held: Map<string, Holding>, since: Map<string, number>, id: string, holding: Holding,
): void {
  if (held.get(id) !== holding) return;
  held.delete(id);
  since.delete(id);
  const live = store.stack(id).at(-1);
  if (live) store.release(id, live);
}

/** Frees a released id's place in `since` on the next tick unless `holds` it again by then. Only the latest release of
 *  an id frees it, so an earlier one's cleanup never drops a place a later one reserved. */
function createFreeing(since: Map<string, number>, holds: (id: string) => boolean) {
  const latest = new Map<string, object>();
  return {
    free(id: string): void {
      const mine = {};
      latest.set(id, mine);
      queueMicrotask(() => {
        if (latest.get(id) !== mine) return;
        latest.delete(id);
        if (!holds(id)) since.delete(id);
      });
    },
    clear(): void { latest.clear(); },
  };
}

/** Bring `seen` up to the ids `parent` resolves: drop the gone, and order the new after everything so far. */
function see(parent: Reflection<unknown>, seen: Map<string, number>): void {
  const ids = new Set(parent.entries().map((e) => e.key));
  for (const id of seen.keys()) if (!ids.has(id)) seen.delete(id);
  for (const id of ids) if (!seen.has(id)) seen.set(id, nextOrder++);
}

function earlier(a: number | undefined, b: number | undefined): number | undefined {
  return a === undefined ? b : b === undefined ? a : Math.min(a, b);
}

/** Entries for holds whose id the parent dropped before the child could take over. */
function droppedHolds<V>(
  leans: ReadonlyMap<string, Lean<V>> | undefined, store: Reflectable<V>, inherited: readonly ReflectedEntry<V>[],
): ReflectedEntry<V>[] {
  if (!leans) return [];
  const listed = new Set(inherited.map((entry) => entry.key));
  const entries: ReflectedEntry<V>[] = [];
  for (const [key, lean] of leans) {
    if (listed.has(key) || store.has(key)) continue;
    const live = (lean.live ??= Object.freeze({ value: lean.value, source: lean.source }));
    entries.push(Object.freeze({ key, live, value: live.value, source: live.source, shadowed: Object.freeze([]) }));
  }
  return entries;
}

function createReleases(end: (id: string, holding: Holding) => void) {
  const holdings = new WeakMap<() => void, Holding>();
  return {
    create(id: string, holding: Holding): () => void {
      const release = () => {
        if (!holdings.delete(release)) return;
        end(id, holding);
      };
      holdings.set(release, holding);
      return release;
    },
    hasOther(holding: Holding, owners: readonly (() => void)[]): boolean {
      const owned = new Set(owners.filter((release) => holdings.get(release) === holding));
      return holding.count > owned.size;
    },
  };
}

function createEntryReader<V>(
  store: Reflectable<V>, parent: ExtensionRegistry<V> | null, readLeans: () => ReadonlyMap<string, Lean<V>> | undefined,
  getVersion: () => number, refreshOrder: () => void, orderOf?: (id: string) => number | undefined,
) {
  // Held weakly: nothing tells a registry without listeners that its parent dropped an entry, and a reader that no
  // longer has the array cannot tell a rebuilt one from it.
  let cached: { version: number; entries: WeakRef<readonly ReflectedEntry<V>[]> } | null = null;
  return (): readonly ReflectedEntry<V>[] => {
    const version = getVersion();
    const known = cached?.version === version ? cached.entries.deref() : undefined;
    if (known) return known;
    refreshOrder();
    const mine = store.entries();
    const inherited = (parent?.entries() ?? []).filter((entry) => !store.has(entry.key));
    const all = [...inherited, ...mine, ...droppedHolds(readLeans(), store, inherited)];
    if (orderOf) all.sort((a, b) => (orderOf(a.key) ?? 0) - (orderOf(b.key) ?? 0));
    const entries = Object.freeze(all);
    cached = { version, entries: new WeakRef(entries) };
    return entries;
  };
}

/** A lean keeps the value readable while the parent drop is waiting on earlier listeners. */
function resolveExtension<V>(
  id: string, store: Reflectable<V>, parent: ExtensionRegistry<V> | null, leans: ReturnType<typeof createLeans<V>> | null,
): V | undefined {
  if (store.has(id)) return store.get(id);
  const inherited = parent?.get(id);
  return inherited === undefined ? leans?.get(id)?.value : inherited;
}

/** The registry {@link createExtensionRegistry} makes, which also tells its owner who else holds an id. */
export interface OwnedExtensionRegistry<V> extends ExtensionRegistry<V> {
  /** Whether a local registration has a live hold outside the supplied disposers. */
  hasOtherHolders(id: string, owners: readonly (() => void)[]): boolean;
}

/** Make an {@link ExtensionRegistry}: one per host that should keep its extensions to itself, or one
 *  shared by hosts that should not. */
export function createExtensionRegistry<V>(options: ExtensionRegistryOptions<V>): OwnedExtensionRegistry<V> {
  const { kind } = options;
  const parent = options.parent ?? null;
  const same = options.same ?? Object.is;
  const store = createReflectable<V>({ name: kind, holdPlace: true });
  const held = new Map<string, Holding>();
  /** When this registry's store came to hold each id it holds. */
  const since = new Map<string, number>();
  const freeing = createFreeing(since, (id) => held.has(id));
  const upstream = parent ? internalsOf.get(parent) : undefined;
  const foreignParent = parent !== null && upstream === undefined;
  /** For a parent this module did not make, which keeps no order to read: when this registry first saw each id. */
  const seen = new Map<string, number>();
  const refreshOrder = (): void => {
    if (foreignParent) see(parent, seen);
    else upstream?.refreshOrder();
  };
  const parentOrder = upstream?.orderOf ?? (foreignParent ? (id: string) => seen.get(id) : undefined);
  const orderOf = (id: string): number | undefined => {
    // A released id keeps its `since` until the next tick, to take its place back if registered again; until then it sits where its parent puts it.
    const mine = held.has(id) ? since.get(id) : leans?.get(id)?.order;
    return earlier(mine, parentOrder?.(id));
  };
  const { notify, subscribe } = createExtensionChanges(store, parent, () => { leans?.settle(); }, () => getVersion());
  const leans = parent ? createLeans(parent, same, {
    batch: (fn) => { store.batch(fn); },
    take(id, lean) {
      held.set(id, lean.holding);
      since.set(id, lean.order);
      store.set(id, lean.value, lean.source !== undefined ? { source: lean.source } : undefined);
    },
    holds: (id, lean) => held.get(id) === lean.holding,
    untake: (id, lean) => {
      untake(store, held, since, id, lean.holding);
    },
  }) : null;

  const get = (id: string): V | undefined => resolveExtension(id, store, parent, leans);
  /** Steps when a hold through the parent begins or ends and moves an id, which neither store's version sees. */
  let reorders = 0;
  const getVersion = (): number => store.getVersion() + (parent?.getVersion() ?? 0) + reorders;
  const keepingOrder = (id: string, change: () => void): void => {
    const before = orderOf(id);
    change();
    if (orderOf(id) === before) return;
    reorders++;
    notify();
  };

  const entries = createEntryReader(store, parent, () => leans?.all(), getVersion, refreshOrder, parentOrder ? orderOf : undefined);
  const releases = createReleases((id, holding) => {
    const leaning = held.get(id)?.token !== holding.token;
    if (leaning && leans?.get(id)?.holding !== holding) return;
    if (--holding.count > 0) return;
    if (leaning) return keepingOrder(id, () => { leans!.drop(id); });
    held.delete(id);
    const live = store.stack(id).at(-1);
    // Queue both order cleanups before the store notifies listeners.
    freeing.free(id);
    if (live) store.release(id, live);
  });

  const registry: OwnedExtensionRegistry<V> = {
    name: kind,
    parent,
    own: store.reflection,
    get,
    has: (id) => store.has(id) || (parent?.has(id) ?? false) || leans?.get(id) !== undefined,
    entries,
    subscribe,
    getVersion,
    hasOtherHolders(id, owners) {
      const holding = held.get(id) ?? leans?.currentHolding(id);
      if (!holding) return get(id) !== undefined;
      return releases.hasOther(holding, owners);
    },
    register(id, value, opts = {}) {
      if (value === undefined) throw new TypeError(`${kind} "${id}" cannot be registered as undefined, which reads as no registration`);
      const have = get(id);
      if (have !== undefined && same(have, value)) {
        const holding = held.get(id) ?? leans?.currentHolding(id);
        if (holding) {
          holding.count++;
          return releases.create(id, holding);
        }
        refreshOrder();
        const lean: Lean<V> = { holding: { token: {}, count: 1 }, value: have, source: opts.source, order: earlier(since.get(id), orderOf(id)) ?? nextOrder++ };
        keepingOrder(id, () => { leans!.add(id, lean); });
        return releases.create(id, lean.holding);
      }
      if (have !== undefined && !same(have, value) && !opts.replace) throw new ExtensionConflictError(kind, id);
      refreshOrder();
      // An id already resolved keeps the place it has, so the parent dropping it later moves nothing.
      const place = orderOf(id);
      const next: Holding = { token: {}, count: 1 };
      held.set(id, next);
      leans?.drop(id);
      if (!since.has(id)) since.set(id, place ?? nextOrder++);
      store.set(id, value, opts.source !== undefined ? { source: opts.source } : undefined);
      return releases.create(id, next);
    },
    clear() {
      held.clear();
      freeing.clear();
      const leaned = leans?.clear() ?? false;
      since.clear();
      const version = store.getVersion();
      store.clear();
      if (!leaned || store.getVersion() !== version) return;
      reorders++;
      notify();
    },
  };
  internalsOf.set(registry, { orderOf, refreshOrder });
  return registry;
}
