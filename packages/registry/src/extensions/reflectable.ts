import { createSnapshotValues } from '../values/snapshotValues';
import { createChangeBatch } from '../signals/changeBatch';
import { createEmitter } from '../signals/emitter';
import { isDev } from '../signals/isDev';

/** One registrant of a key: its value and, when the registrant named one, where it came from. */
export interface Registrant<V> {
  readonly value: V;
  readonly source: string | undefined;
  /** The tier `push` placed it in, when it was given one: see {@link PushOptions.rank}. */
  readonly rank?: number;
  /** Set when `push` registered it as an engine default: see {@link PushOptions.fallback}. */
  readonly fallback?: true;
}

/** One key as a reflection reports it. */
export interface ReflectedEntry<V, K = string> extends Registrant<V> {
  readonly key: K;
  /** The registrant whose `value`, `source`, `rank` and `fallback` this entry carries. The same
   *  object across snapshots, and the one `shadowed` lists once it is
   *  displaced, so it identifies the registrant to {@link Reflectable.release}. */
  readonly live: Registrant<V>;
  /** The registrants beneath this one, in stack order: lowest rank first, and oldest first within a rank.
   *  Non-empty means two registrants claimed one key — a conflict, resolved highest rank, then newest, wins. */
  readonly shadowed: readonly Registrant<V>[];
}

/**
 * The read-only face of a registry: what is registered, what displaced what,
 * and a way to hear about changes. Every kit registry that embeds a
 * {@link Reflectable} hands this out, so a debug overlay or a conflict check
 * can walk any of them the same way.
 *
 * `subscribe` and `getVersion` are shaped for `useSyncExternalStore`; so is
 * `entries`, which returns the same frozen array until the next change.
 */
export interface Reflection<V, K = string> {
  /** What the registry holds, in a few plain words (`'paint kinds'`), when it was given one. */
  readonly name?: string;
  get(key: K): V | undefined;
  has(key: K): boolean;
  /** Every key's live registrant, in the order each key was first registered. */
  entries(): readonly ReflectedEntry<V, K>[];
  /** Called after every change. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** Advances on every change. */
  getVersion(): number;
}

/** Options for {@link createReflectable}. */
export interface ReflectableOptions {
  /** What the registry holds, in a few plain words: `'paint kinds'`, `'cameras'`. Its reflection reports it,
   *  and its development warnings lead with it. */
  name?: string;
  /** Registrants of one key are layers by design, each free to override or compose over the ones beneath it:
   *  a push over a live registrant is never a clash, and draws no development warning. */
  layered?: boolean;
  /** A key whose last registrant is released keeps its place in registration order until the current
   *  microtasks have run, so releasing one and pushing its replacement in the same tick, as a React effect
   *  re-running does, leaves the key where it was. Until then the key reads as absent. */
  holdPlace?: boolean;
}

/** Options for {@link Reflectable.push} and {@link Reflectable.set}. */
export interface RegisterOptions {
  /** Who registered this — `'kit'`, a package, a plugin id. Reported, never interpreted. */
  source?: string;
}

/** Options for {@link Reflectable.push}. */
export interface PushOptions extends RegisterOptions {
  /** The tier the registrant joins. A key's registrants stack by rank, then by
   *  age: a newer registrant goes over every one of its rank or lower and under
   *  every one ranked higher, so an override tier can stay live over registrants
   *  that arrive after it. Default 0. `NaN`, which orders against no rank, throws a `RangeError`. */
  rank?: number;
  /** An engine default, meant to be replaced. A fallback goes beneath every registrant of its rank that is not a
   *  fallback, and over the fallbacks already there, so one registered late (a module imported after an app's
   *  override) never covers the override; it raises no clash warning. Pushing a registrant that is not a fallback over
   *  one of the same rank that is not either, holding a different value, is a clash, warned of once in development;
   *  over a fallback, or at a higher rank, it is a deliberate override. */
  fallback?: boolean;
}

/**
 * A keyed store that keeps its own {@link Reflection}. The registry owning it
 * writes through `push` / `set` / `delete` and hands out `reflection`.
 */
export interface Reflectable<V, K = string> extends Reflection<V, K> {
  /** Register `value` over whatever `key` holds and return its release.
   *  Registrants stack, newest live (by rank, and a fallback beneath its rank's others: see {@link PushOptions}):
   *  releasing the live one uncovers the one it displaced, and releasing a displaced one removes only it.
   *  Double-release safe. The registrant pushed need not be the live one; find it in {@link stack} by identity. */
  push(key: K, value: V, options?: PushOptions): () => void;
  /** Replace `key`'s live registrant in place, the way `Map.set` does — for
   *  registries where a second registration means "newer version", not
   *  "override". The replacement takes the rank and the fallback mark of the one it replaces. Records no conflict. Returns a release that removes this
   *  registrant if it is still there, and does nothing once a later `set`
   *  replaced it. */
  set(key: K, value: V, options?: RegisterOptions): () => void;
  /** Put `value` where `registrant` stands under `key`, keeping its place, source, rank and fallback mark. Returns the
   *  registrant now there, or undefined when `registrant` was gone. The release `push` or `set` gave for the old one
   *  does nothing after; take the new one out with {@link release}. */
  replace(key: K, registrant: Registrant<V>, value: V): Registrant<V> | undefined;
  /** Remove exactly `registrant` — one a reflection reported under `key`, live
   *  or shadowed, written by `push` or by `set`. Removing the live one uncovers
   *  the one beneath. Returns whether it was there; the release `push` returned
   *  for it does nothing afterward, and the reverse. */
  release(key: K, registrant: Registrant<V>): boolean;
  /** Drop every registrant of `key`. Returns whether there was one. */
  delete(key: K): boolean;
  clear(): void;
  /** Announce a change the store cannot see — a registered value mutated in place. */
  bump(): void;
  /** Run `fn`, announcing whatever it changed as one change when it returns:
   *  one version step and one notification, or none if it changed nothing.
   *  Nests; the outermost call announces. */
  batch<T>(fn: () => T): T;
  /** Every registrant of `key`, the live one last, as `entries()` would order its `shadowed` then `live`:
   *  empty when the key holds none. A frozen array, the same one until `key` changes, read without
   *  building the store's entries. */
  stack(key: K): readonly Registrant<V>[];
  /** This store as a {@link Reflection}, with no write methods on it. */
  readonly reflection: Reflection<V, K>;
}

const NONE: readonly never[] = Object.freeze([]);

function registrantOf<V>(value: V, options: PushOptions | undefined): Registrant<V> {
  if (Number.isNaN(options?.rank)) throw new RangeError('weasel: a registrant\'s rank cannot be NaN, which no other rank orders against');
  const registrant: { value: V; source: string | undefined; rank?: number; fallback?: true } = { value, source: options?.source };
  if (options?.rank !== undefined) registrant.rank = options.rank;
  if (options?.fallback) registrant.fallback = true;
  return Object.freeze(registrant);
}

/** The most pairs of sources a held key remembers warning of; one pushed out warns again when it next clashes. */
const CLASH_PAIRS_KEPT = 256;

/** The development warning for a push over a same-rank registrant that is not a fallback: once per key and
 *  pair of sources while the key stays held. */
function createClashWarnings<K, V>(name: string | undefined) {
  const prefix = name === undefined ? 'weasel' : `weasel ${name}`;
  const warned = new Map<K, Set<string>>();
  const named = (r: Registrant<V>) => (r.source === undefined ? 'an unnamed registrant' : `"${r.source}"`);
  return {
    /** `above` is how many registrants rank over `over`. */
    warn(key: K, under: Registrant<V>, over: Registrant<V>, above: number): void {
      const pair = JSON.stringify([under.source ?? null, over.source ?? null]);
      const seen = warned.get(key) ?? new Set<string>();
      if (seen.has(pair)) return;
      warned.set(key, seen.add(pair));
      if (seen.size > CLASH_PAIRS_KEPT) seen.delete(seen.values().next().value!);
      console.warn(
        `${prefix}: ${named(over)} registered "${keyText(key)}" over ${named(under)}, which is not an engine default. ` +
        (above === 0 ? 'The newer one is live'
          : above === 1 ? 'The newer one is under a higher-ranked registrant, and goes live over it once that one is released'
            : `The newer one is under ${above} higher-ranked registrants, and goes live once all of them are released`) +
        '; release one, or push the override at a higher rank.',
      );
    },
    forget: (key: K) => { warned.delete(key); },
    clear: () => { warned.clear(); },
  };
}

/** `key` as a warning names it; a key no `String` call can spell, such as an object with no prototype, by its type. */
function keyText(key: unknown): string {
  try {
    return String(key);
  } catch {
    return `<${typeof key}>`;
  }
}

/** A version, the listeners told when it moves, and the batching that makes many changes one step. */
function createChanges() {
  const listeners = createEmitter();
  let version = 0;
  // Nested: a registry over this one drops its caches in a listener, and must do so before the write that asked returns.
  const { changed, batch } = createChangeBatch(() => {
    version++;
    listeners.emit();
  }, { nested: true });
  return {
    changed,
    batch,
    subscribe: listeners.subscribe,
    getVersion: () => version,
  };
}

/** `stack` with the registrant at `i` replaced by `by`, or taken out without one. */
const stackWith = <V>(stack: readonly Registrant<V>[], i: number, ...by: Registrant<V>[]): readonly Registrant<V>[] =>
  Object.freeze([...stack.slice(0, i), ...by, ...stack.slice(i + 1)]);

/** Every key's live registrant and what it shadows, skipping keys only holding their place. */
function entriesOf<V, K>(stacks: ReadonlyMap<K, readonly Registrant<V>[]>): readonly ReflectedEntry<V, K>[] {
  const entries: ReflectedEntry<V, K>[] = [];
  for (const [key, stack] of stacks) {
    const live = stack.at(-1);
    if (!live) continue;
    entries.push(Object.freeze({
      key, live, value: live.value, source: live.source, shadowed: Object.freeze(stack.slice(0, -1)),
      ...(live.rank === undefined ? {} : { rank: live.rank }),
      ...(live.fallback ? { fallback: true as const } : {}),
    }));
  }
  return Object.freeze(entries);
}

/**
 * Create a keyed store with a uniform reflection surface.
 *
 * Deliberately only the cross-cutting part of a registry: validation, lookup
 * fallbacks and lifecycle stay with the registry that embeds it.
 */
export function createReflectable<V, K = string>(options?: ReflectableOptions): Reflectable<V, K> {
  const name = options?.name;
  const layered = options?.layered ?? false;
  const holdPlace = options?.holdPlace ?? false;
  /** Each key's registrants, live last, replaced whole on every write so `stack` can hand one out. An empty
   *  array is a key holding its place under `holdPlace`. */
  const stacks = new Map<K, readonly Registrant<V>[]>();
  /** Dropped on every change, announced or still held by a `batch`, so `entries` inside one sees it and no
   *  removed registrant stays reachable through it. */
  let snapshot: readonly ReflectedEntry<V, K>[] | null = null;
  const changes = createChanges();
  function changed(): void {
    snapshot = null;
    changes.changed();
  }

  const clashes = createClashWarnings<K, V>(name);

  const reflection: Reflection<V, K> = {
    ...(name === undefined ? {} : { name }),
    get: (key) => stacks.get(key)?.at(-1)?.value,
    has: (key) => (stacks.get(key)?.length ?? 0) > 0,
    entries() {
      snapshot ??= entriesOf(stacks);
      return snapshot;
    },
    subscribe: changes.subscribe,
    getVersion: changes.getVersion,
  };

  function release(key: K, registrant: Registrant<V>): boolean {
    const stack = stacks.get(key);
    const i = stack ? stack.lastIndexOf(registrant) : -1;
    if (i === -1) return false;
    if (stack!.length > 1) stacks.set(key, stackWith(stack!, i));
    else {
      clashes.forget(key);
      if (holdPlace) {
        const held: readonly Registrant<V>[] = Object.freeze([]);
        stacks.set(key, held);
        queueMicrotask(() => {
          if (stacks.get(key) === held) stacks.delete(key);
        });
      } else stacks.delete(key);
    }
    changed();
    return true;
  }

  /** Holds `stack`, which `registrant` has just joined, under `key`; returns that registrant's release. */
  function put(key: K, stack: readonly Registrant<V>[], registrant: Registrant<V>): () => void {
    stacks.set(key, stack);
    changed();
    return () => {
      release(key, registrant);
    };
  }

  return {
    ...reflection,
    reflection,
    release,
    stack: (key) => {
      const stack = stacks.get(key);
      return stack?.length ? stack : NONE;
    },
    push(key, value, options) {
      const registrant = registrantOf(value, options);
      const rank = registrant.rank ?? 0;
      const stack = stacks.get(key) ?? NONE;
      let at = stack.length;
      while (at > 0 && (stack[at - 1]!.rank ?? 0) > rank) at--;
      // A rank's fallbacks sit beneath its other registrants, whenever each arrived.
      if (registrant.fallback) while (at > 0 && (stack[at - 1]!.rank ?? 0) === rank && !stack[at - 1]!.fallback) at--;
      const under = stack[at - 1];
      if (under && !layered && !under.fallback && under.value !== value && (under.rank ?? 0) === rank && isDev()) clashes.warn(key, under, registrant, stack.length - at);
      return put(key, Object.freeze([...stack.slice(0, at), registrant, ...stack.slice(at)]), registrant);
    },
    set(key, value, options) {
      const stack = stacks.get(key) ?? NONE;
      const live = stack.at(-1);
      const registrant = registrantOf(value, { source: options?.source, rank: live?.rank, fallback: live?.fallback });
      return put(key, Object.freeze([...stack.slice(0, -1), registrant]), registrant);
    },
    replace(key, registrant, value) {
      const stack = stacks.get(key) ?? NONE;
      const i = stack.lastIndexOf(registrant);
      if (i === -1) return undefined;
      const { source, rank, fallback } = registrant;
      const next = registrantOf(value, { source, rank, fallback });
      stacks.set(key, stackWith(stack, i, next));
      changed();
      return next;
    },
    delete(key) {
      clashes.forget(key);
      const had = (stacks.get(key)?.length ?? 0) > 0;
      stacks.delete(key);
      if (had) changed();
      return had;
    },
    clear() {
      clashes.clear();
      const had = [...stacks.values()].some((stack) => stack.length > 0);
      stacks.clear();
      if (had) changed();
    },
    bump: changed,
    batch: changes.batch,
  };
}

/** A reader of `reflection`'s live values in the order their keys were first registered: the same frozen
 *  array until the reflection's entries change. */
export function createValuesReader<V, K>(reflection: Reflection<V, K>): () => readonly V[] {
  const valuesOf = createSnapshotValues<V>();
  return () => valuesOf(reflection.entries());
}
