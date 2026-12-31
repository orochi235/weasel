import { createExtensionChanges } from './extensionChanges';
import { createEntryReader, createOwnReflection } from './extensionEntries';
import { createLeans, createWatch, type Holding, type Lean, type Leans, type Watch } from './extensionLeans';
import { createReflectable, type Reflection } from './reflectable';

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
 *   the id resolves to through the parent is held there: a different value in the parent ends the
 *   hold, and if the parent drops the id the child takes it over, handing it back at once if the
 *   parent registers it again in the same tick.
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
  watch: Watch;
}
const internalsOf = new WeakMap<object, Internals>();

/** What a registry holds itself: each id's value, who holds it, and when it came to. */
function createOwn<V>(kind: string) {
  const store = createReflectable<V>({ name: kind, holdPlace: true });
  const held = new Map<string, Holding>();
  const since = new Map<string, number>();
  /** The latest release of each id, so an earlier one's cleanup never drops a place a later one reserved. */
  const freeing = new Map<string, object>();
  /** Frees the place of `id` on the next tick, unless it is held again by then or a later release reserves it anew. */
  const free = (id: string): void => {
    const mine = {};
    freeing.set(id, mine);
    queueMicrotask(() => {
      if (freeing.get(id) !== mine) return;
      freeing.delete(id);
      if (!held.has(id)) since.delete(id);
    });
  };
  const drop = (id: string): void => {
    held.delete(id);
    const live = store.stack(id).at(-1);
    if (live) store.release(id, live);
  };
  return {
    store,
    holding: (id: string): Holding | undefined => held.get(id),
    /** The place of an id held here, or until the tick ends of one released, which takes it back if registered again. */
    placeOf: (id: string): number | undefined => since.get(id),
    /** Hold `value` under `id`. A place the id keeps here, reserved by a release this tick, wins over `place` unless `moved`. */
    put(id: string, holding: Holding, value: V, source: string | undefined, place: number, moved = false): void {
      held.set(id, holding);
      if (moved || !since.has(id)) since.set(id, place);
      store.set(id, value, source !== undefined ? { source } : undefined);
    },
    /** Remove an id, its place freed on the next tick unless it is held again by then. */
    release(id: string): void {
      free(id);
      drop(id);
    },
    /** Keep `place` for an id whose hold through the parent ended, until the tick ends, as {@link release} keeps an own one's. */
    reserve(id: string, place: number): void {
      since.set(id, place);
      free(id);
    },
    /** Remove an id and its place at once. */
    forget(id: string): void {
      since.delete(id);
      drop(id);
    },
    clear(): void {
      held.clear();
      freeing.clear();
      since.clear();
      store.clear();
    },
  };
}

type Own<V> = ReturnType<typeof createOwn<V>>;

/** The order of a parent another module made, which keeps none to read: when each id it resolves was first seen here. */
function createSeenOrder(parent: Reflection<unknown>): Pick<Internals, 'orderOf' | 'refreshOrder'> {
  const seen = new Map<string, number>();
  return {
    orderOf: (id) => seen.get(id),
    refreshOrder() {
      const ids = new Set(parent.entries().map((e) => e.key));
      for (const id of seen.keys()) if (!ids.has(id)) seen.delete(id);
      for (const id of ids) if (!seen.has(id)) seen.set(id, nextOrder++);
    },
  };
}

function earlier(a: number | undefined, b: number | undefined): number | undefined {
  return a === undefined ? b : b === undefined ? a : Math.min(a, b);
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

/** What a registry answers for an id: its hold through the parent first, then its own, then the parent's. */
function createAnswers<V>(
  own: Own<V>, parent: Reflection<V> | null, leans: Leans<V> | null, parentOrder: Pick<Internals, 'orderOf'> | undefined,
) {
  /** What a further registration of the value `id` resolves to joins: this registry's own, or its hold through the parent. */
  const holdingOf = (id: string): Holding | undefined => {
    const lean = leans?.get(id);
    if (!lean) return own.holding(id);
    return leans!.isLive(id, lean) ? lean.holding : undefined;
  };
  const orderOf = (id: string): number | undefined => {
    const lean = leans?.get(id);
    // A released id sits where its parent puts it, though its own place waits out the tick.
    const place = lean ? lean.order : own.placeOf(id);
    return earlier(holdingOf(id) ? place : undefined, parentOrder?.orderOf(id));
  };
  const get = (id: string): V | undefined => {
    const lean = leans?.get(id);
    if (!lean && own.store.has(id)) return own.store.get(id);
    const inherited = parent?.get(id);
    // A replacement this read sees ends the hold, as any other look at the parent does, so the parent dropping the id
    // later cannot hand back the value it displaced.
    if (lean) leans!.isLive(id, lean);
    return inherited === undefined && lean && !lean.displaced ? lean.value : inherited;
  };
  return { get, holdingOf, orderOf };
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
  const own = createOwn<V>(kind);
  const { store } = own;
  const upstream = parent ? internalsOf.get(parent) : undefined;
  const parentOrder = upstream ?? (parent ? createSeenOrder(parent) : undefined);
  const refreshOrder = (): void => { parentOrder?.refreshOrder(); };
  const { watch, wrote, wroteAll } = createWatch(upstream?.watch);
  const leans = parent ? createLeans(parent, same, upstream?.watch, {
    batch: (fn) => { store.batch(fn); },
    // The hold's place is where the id stands, not one this registry's own earlier registration left reserved.
    take: (id, lean) => { own.put(id, lean.holding, lean.value, lean.source, lean.order, true); },
    untake: (id, lean) => { if (own.holding(id) === lean.holding) own.forget(id); },
  }) : null;

  const { get, holdingOf, orderOf } = createAnswers(own, parent, leans, parentOrder);

  const { notify, subscribe } = createExtensionChanges(store, parent, () => { leans?.settle(); }, () => getVersion());
  /** Steps when a hold through the parent begins or ends and changes what is read, which neither store's version sees. */
  let reorders = 0;
  const getVersion = (): number => store.getVersion() + (parent?.getVersion() ?? 0) + reorders;
  /** Runs `change`, which may write to the store and to the holds of `id`, and announces once whatever it changed. */
  const changing = (id: string, change: () => void): void => {
    const version = store.getVersion();
    const order = orderOf(id);
    const value = get(id);
    store.batch(change);
    if (store.getVersion() !== version || (orderOf(id) === order && Object.is(get(id), value))) return;
    reorders++;
    notify();
  };

  const entries = createEntryReader({ store, parent, leans, getVersion, refreshOrder, orderOf: parentOrder ? orderOf : undefined });
  const releases = createReleases((id, holding) => {
    const leaning = leans?.get(id)?.holding === holding;
    const owning = own.holding(id) === holding;
    if ((!leaning && !owning) || --holding.count > 0) return;
    changing(id, () => {
      if (leaning) {
        // Its place waits out the tick, as an own registration's does; a displaced hold had none left to keep.
        const lean = leans!.get(id)!;
        if (leans!.isLive(id, lean)) own.reserve(id, lean.order);
        leans!.drop(id);
      }
      if (owning) own.release(id);
      wrote(id);
    });
  });

  const registry: OwnedExtensionRegistry<V> = {
    name: kind,
    parent,
    own: parent && leans
      ? createOwnReflection({ name: kind, store, parent, leans, getVersion, subscribe, orderOf })
      : store.reflection,
    get,
    has: (id) => get(id) !== undefined,
    entries,
    subscribe,
    getVersion,
    hasOtherHolders(id, owners) {
      const holding = holdingOf(id);
      if (!holding) return get(id) !== undefined;
      return releases.hasOther(holding, owners);
    },
    register(id, value, opts = {}) {
      if (value === undefined) throw new TypeError(`${kind} "${id}" cannot be registered as undefined, which reads as no registration`);
      const have = get(id);
      if (have !== undefined && same(have, value)) {
        const holding = holdingOf(id);
        if (holding) {
          holding.count++;
          return releases.create(id, holding);
        }
        refreshOrder();
        const lean: Lean<V> = { holding: { count: 1 }, value: have, source: opts.source, order: earlier(leans!.get(id) ? undefined : own.placeOf(id), orderOf(id)) ?? nextOrder++ };
        changing(id, () => {
          leans!.settle(id);
          leans!.add(id, lean);
        });
        return releases.create(id, lean.holding);
      }
      if (have !== undefined && !opts.replace) throw new ExtensionConflictError(kind, id);
      refreshOrder();
      // An id already resolved keeps the place it has, so the parent dropping it later moves nothing.
      const place = orderOf(id) ?? own.placeOf(id) ?? nextOrder++;
      const next: Holding = { count: 1 };
      store.batch(() => {
        leans?.settle(id);
        leans?.drop(id);
        own.put(id, next, value, opts.source, place);
        wrote(id);
      });
      return releases.create(id, next);
    },
    clear() {
      const version = store.getVersion();
      let leaned = false;
      store.batch(() => {
        leaned = leans?.clear() ?? false;
        own.clear();
        wroteAll();
      });
      if (!leaned || store.getVersion() !== version) return;
      reorders++;
      notify();
    },
  };
  internalsOf.set(registry, { orderOf, refreshOrder, watch });
  return registry;
}
