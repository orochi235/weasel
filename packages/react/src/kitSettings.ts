import { createEmitter } from '@weasel-js/registry';
import type { KitSettings } from './index';

/** A value a settings leaf can hold. */
export type KitSettingLeaf = number | string | boolean;

/** `T` with every area and leaf optional: what a provider sets. A key holding a dot has no path ({@link KitSettingPath}),
 *  so it cannot be set. */
export type KitSettingsOverrides<T = KitSettings> = {
  [K in keyof T]?: K extends `${string}.${string}` ? never : T[K] extends KitSettingLeaf ? T[K] : KitSettingsOverrides<T[K]>;
};

/**
 * The dotted path of every leaf in `T`: `'tree.typeaheadMs'`. A key holding a dot, at any depth, has no path: its
 * path would read as another leaf's (`{ 'a.b': 1, a: { b: 2 } }` gives two leaves one path), so none is advertised.
 */
export type KitSettingPath<T = KitSettings> = {
  [K in keyof T & string]: K extends `${string}.${string}`
    ? never
    : T[K] extends KitSettingLeaf ? K : `${K}.${KitSettingPath<T[K]>}`;
}[keyof T & string];

/** The type of the leaf at `P` in `T`. */
export type KitSettingAt<P extends string, T = KitSettings> = P extends `${infer H}.${infer R}`
  ? H extends keyof T ? KitSettingAt<R, T[H]> : never
  : P extends keyof T ? T[P] : never;

/** Reads settings by path and says when any of them changed. */
export interface KitSettingsStore<T = KitSettings> {
  /** The value at `path`: this store's own, else the nearest ancestor's, else `undefined`. */
  get<P extends KitSettingPath<T>>(path: P): KitSettingAt<P, T> | undefined;
  subscribe(listener: () => void): () => void;
}

/** A store whose own overrides can be replaced. */
export interface WritableKitSettingsStore<T = KitSettings> extends KitSettingsStore<T> {
  /** Replace this store's own overrides, notifying only when some leaf's value changed. */
  set(overrides: KitSettingsOverrides<T>): void;
}

function flatten(tree: unknown, prefix: string | undefined, out: Map<string, unknown>): Map<string, unknown> {
  if (tree === null || typeof tree !== 'object') return out;
  for (const [key, value] of Object.entries(tree)) {
    // A key holding a dot has no path; joined, it would read as another leaf's.
    if (value === undefined || key.includes('.')) continue;
    const path = prefix === undefined ? key : `${prefix}.${key}`;
    if (value !== null && typeof value === 'object') flatten(value, path, out);
    else out.set(path, value);
  }
  return out;
}

const sameLeaves = (a: Map<string, unknown>, b: Map<string, unknown>): boolean =>
  a.size === b.size && [...a].every(([path, value]) => b.has(path) && Object.is(b.get(path), value));

export function mergeKitSettings(
  parent: ReadonlyMap<string, unknown>,
  overrides: KitSettingsOverrides,
  previous: Map<string, unknown>,
): Map<string, unknown> {
  const next = flatten(overrides, undefined, new Map(parent));
  return sameLeaves(previous, next) ? previous : next;
}

/**
 * A settings store holding `overrides`, reading through to `parent` for any
 * leaf it does not set. A change in the parent notifies this store's
 * listeners too.
 */
export function createKitSettingsStore<T = KitSettings>(
  overrides: KitSettingsOverrides<T> = {},
  parent: KitSettingsStore<T> | null = null,
): WritableKitSettingsStore<T> {
  const { get, subscribe, set } = createStagedKitSettingsStore(overrides, parent);
  return { get, subscribe, set };
}

/** A writable store whose writes can be split: `stage` changes what `get` reads, `flush` tells listeners. */
export interface StagedKitSettingsStore<T = KitSettings> extends WritableKitSettingsStore<T> {
  /** Replace this store's own overrides without notifying; the next `flush` does. */
  stage(overrides: KitSettingsOverrides<T>): void;
  /** Notify listeners if some leaf's value differs from the last notice's, however many writes were staged between. */
  flush(): void;
}

/** {@link createKitSettingsStore}, with `set` split into `stage` and `flush`. Not exported from the package. */
export function createStagedKitSettingsStore<T = KitSettings>(
  overrides: KitSettingsOverrides<T> = {},
  parent: KitSettingsStore<T> | null = null,
): StagedKitSettingsStore<T> {
  // The overrides as they were installed, flattened: the only reading, so `get` and every notice agree, and a caller
  // mutating the object it passed changes nothing until it passes it again.
  let leaves = flatten(overrides, undefined, new Map());
  // The leaves listeners last heard of: a staged write that comes back to them before the flush tells no one.
  let published = leaves;
  let pending = false;
  const listeners = createEmitter();
  const notify = (): void => listeners.emit();
  let unhookParent: (() => void) | null = null;

  const stage = (next: KitSettingsOverrides<T>): void => {
    const nextLeaves = flatten(next, undefined, new Map());
    if (sameLeaves(leaves, nextLeaves)) return;
    leaves = nextLeaves;
    pending = true;
  };
  const flush = (): void => {
    if (!pending) return;
    pending = false;
    const previous = published;
    published = leaves;
    const changed = (path: string, before: unknown, after: unknown): boolean => {
      if (Object.is(before, after)) return false;
      const inherited = before === undefined || after === undefined ? parent?.get(path as KitSettingPath<T>) : undefined;
      return !Object.is(before === undefined ? inherited : before, after === undefined ? inherited : after);
    };
    for (const [path, value] of leaves) {
      if (changed(path, previous.get(path), value)) return notify();
    }
    for (const [path, value] of previous) {
      if (!leaves.has(path) && changed(path, value, undefined)) return notify();
    }
  };

  return {
    get(path) {
      const value = leaves.get(path);
      return (value !== undefined ? value : parent?.get(path)) as never;
    },
    subscribe(listener) {
      const off = listeners.subscribe(listener);
      if (parent && unhookParent === null) unhookParent = parent.subscribe(notify);
      return () => {
        off();
        if (listeners.size === 0 && unhookParent) {
          unhookParent();
          unhookParent = null;
        }
      };
    },
    set(next) {
      stage(next);
      flush();
    },
    stage,
    flush,
  };
}

/** The store read where no provider is mounted: it sets nothing. */
export const NO_KIT_SETTINGS: KitSettingsStore = createKitSettingsStore();
