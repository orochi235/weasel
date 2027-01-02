import { useCallback, useMemo, useSyncExternalStore } from 'react';
import {
  prefHoldsValue, prefLeaves, PREF_ELSE, prefValueAt,
  type PrefChainOf, type PrefGroup, type PrefGroupAt, type PrefGroupPath, type PrefPath, type PrefScope, type PrefSelection,
  type PrefValueAt, type PrefValuesOf,
} from '@weasel-js/prefs-schema';
import { useLatest } from '@weasel-js/react';
import { isPlainObject } from '@weasel-js/registry';
import { mergePrefPatch, type PrefGroupPatch } from './groupPatch';
import { applyPreferencePatch } from './patchWrites';
import { admittedSelectors, prefReadSelectors } from './splitCheck';
import { createFormReader, type FormReader, type FormShown } from './formReader';
import type { PrefsFormLayer } from './formLayer';
import { schemaLeaves } from './formPlace';
import { optionsNamed, type PrefsFormScope, type PrefsScopeOptions, scopeLabel, withoutHidden } from './formScope';
import type { PrefsStore } from './store';

export type { PrefGroupPatch, PrefLeafPatch, PrefPatchFields } from './groupPatch';

/** One leaf of `store`, as React state. */
export function usePref<S extends PrefGroup, P extends PrefPath<S>>(
  store: PrefsStore<S>,
  path: P,
): [
  PrefValueAt<S, P>,
  (next: PrefValueAt<S, P> | ((prev: PrefValueAt<S, P>) => PrefValueAt<S, P>)) => void,
] {
  const subscribe = useCallback((onChange: () => void) => store.subscribe(onChange), [store]);
  const getSnapshot = () => store.get(path);
  const value = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const set = useCallback(
    (next: PrefValueAt<S, P> | ((prev: PrefValueAt<S, P>) => PrefValueAt<S, P>)) => {
      store.set(
        path,
        typeof next === 'function'
          ? (next as (prev: PrefValueAt<S, P>) => PrefValueAt<S, P>)(store.get(path))
          : next,
      );
    },
    [store, path],
  );
  return [value, set];
}

/** A group of `store` as React state: its values as one object, ready to spread into options typed by
 *  `PrefValuesOf` of the same group, and a setter that writes each leaf a patch names, an object leaf's patch
 *  merged into what it holds. */
export function usePrefGroup<S extends PrefGroup, P extends PrefGroupPath<S>>(
  store: PrefsStore<S>,
  path: P,
): [PrefValuesOf<PrefGroupAt<S, P>>, (patch: PrefGroupPatch<PrefGroupAt<S, P>>) => void] {
  const subscribe = useCallback((onChange: () => void) => store.subscribe(onChange), [store]);
  const getSnapshot = () => prefValueAt(store.values(), path) as PrefValuesOf<PrefGroupAt<S, P>>;
  const value = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const source = useMemo(() => {
    const leaves = new Map([...prefLeaves(store.schema)].filter(([, leaf]) => prefHoldsValue(leaf)));
    return { leaves, selectors: prefReadSelectors(leaves), admitted: admittedSelectors(store.schema) };
  }, [store]);
  const set = useCallback(
    (patch: PrefGroupPatch<PrefGroupAt<S, P>>) => {
      const values = new Map<string, unknown>();
      const collect = (at: string, part: object): void => {
        for (const [key, next] of Object.entries(part)) {
          const leafPath = `${at}.${key}`;
          if (source.leaves.has(leafPath)) values.set(leafPath, next);
          else if (isPlainObject(next)) collect(leafPath, next);
          else console.warn(`[prefs] no leaf or group at "${leafPath}"; ignoring it`);
        }
      };
      collect(path, patch);
      store.batch(() => applyPreferencePatch(source, values, (leafPath) => store.get(leafPath as PrefPath<S>), (leafPath, next, at) => {
        const pref = source.leaves.get(leafPath)!;
        const key = leafPath as PrefPath<S>;
        const value = pref.kind === 'object' ? mergePrefPatch(pref, store.get(key, { at }), next) : next;
        store.set(key, value as never, { at });
      }));
    },
    [store, path, source],
  );
  return [value, set];
}

/** Everything a `PrefsForm` or `PrefsDialog` takes from a store, under the props' own names. Bound to a scope or a layer,
 *  what it reads and writes is theirs alone: see `usePrefsState`. */
export interface PrefsFormBinding<S extends PrefGroup = PrefGroup> {
  schema: S;
  values: Record<string, unknown>;
  onChange: (path: string, value: unknown) => void;
  auto: ReadonlySet<string>;
  onAutoChange: (path: string, next: boolean) => void;
  onReset: (path: string) => void;
  isAtReset: (path: string) => boolean;
  scopes: ReadonlyMap<string, PrefScope>;
  onChangeAt: (path: string, value: unknown, at: PrefSelection) => void;
  chainOf?: PrefChainOf;
  /** The scope it is bound to, where it is to one. */
  scope?: PrefsFormScope;
  /** The layer it is bound to, in a store of several, or in one of a single layer that refuses some write. */
  layer?: PrefsFormLayer;
  /** What its edits are written to: an edit in progress is written before another store, or another source of a layer,
   *  takes its place. */
  writesTo: Pick<PrefsStore<S>, 'beforeSetLayer'>;
}

/** Which scope and which layer the `form` of `usePrefsState` reads and writes. */
export interface PrefsStateOptions {
  scope?: PrefsScopeOptions;
  /** By name. Left out, or one the store lacks, the layer a plain write goes to. Ignored for a store with one layer. */
  layer?: string;
}

const NOTHING: Partial<FormShown> = {};
const NO_FORM = { subscribe: () => () => {}, shown: () => undefined };

type ScopeName = readonly [option: string, name: string | null];
/** What `options` calls each option `rows` name, the form's own, and the shared value, as JSON: `null` for one it leaves out. */
const namesIn = (schema: PrefGroup, options: PrefsScopeOptions, rows: NonNullable<FormShown['rows']>): string =>
  JSON.stringify([...new Set([PREF_ELSE, options.option ?? PREF_ELSE, ...optionsNamed(rows)])].map((id): ScopeName => [id, scopeLabel(schemaLeaves(schema), options, id) ?? null]));
const hiddenIn = (names: string): string => JSON.stringify((JSON.parse(names) as ScopeName[]).filter(([, name]) => name === null).map(([id]) => id));

/** The rows of `form` under the names `options` gives their options. The same object until a row changes, or an answer of
 *  `label`, or what `canEditAt` answers by. */
function useFormScope(schema: PrefGroup, options: PrefsScopeOptions | undefined, { rows, grounds }: Partial<FormShown>, reader: FormReader | undefined): PrefsFormScope | undefined {
  const { selector, option } = options ?? {};
  const latest = useLatest(options);
  // As text, since an inline `label` is another function at each render and may answer as it did.
  const answers = options && rows ? namesIn(schema, options, rows) : '[]';
  const hidden = hiddenIn(answers);
  const shown = useMemo(() => {
    const left = new Set(JSON.parse(hidden) as string[]);
    return rows && withoutHidden(rows, (id) => left.has(id));
  }, [rows, hidden]);
  return useMemo(() => {
    if (selector === undefined || !shown || !reader) return undefined;
    const names = new Map(JSON.parse(answers) as ScopeName[]);
    const label = (id: string): string | undefined => (names.has(id) ? names.get(id) ?? undefined : scopeLabel(schemaLeaves(schema), latest.current ?? { selector }, id));
    // Another function each time, so that what is drawn by its answers is drawn again.
    return { selector, option, rows: shown, label, canEditAt: (path, at) => reader.canEditAt(path, at) };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `grounds` is what the answers turn on
  }, [schema, selector, option, shown, answers, latest, reader, grounds]);
}

/** The whole of `store` as React state: `values`, `set`, `auto` (the leaves now unpinned) and `setAuto`,
 *  `reset`, which puts a leaf or a group back as its schema says, and `unset` (the leaves nothing is stored
 *  for); for its scoped values, `scopes` and `setAt`. `stored` is `store.stored()`. `form` is all of it under
 *  `PrefsForm`'s prop names, to spread on: `<PrefsForm {...form} />`.
 *
 *  `scope` binds `form` to one option of a selector, and in a store of several layers it is always bound to one of them,
 *  `layer`: its `values`, `auto`, and `scopes` are what that reads, itself and what lies behind it, and its writes go there
 *  alone. A leaf another layer locks shows the value in force. Each selector shows the option the layer itself has, whatever
 *  scope the form is on. Below the shared value, `onReset` passes over a leaf the scope's selector does not split. `onChange`
 *  writes nothing to a row that is `held`, and `onChangeAt` nothing where the scope's `canEditAt` says no. An edit of a leaf
 *  that is auto turns that off, and each other option keeps the auto value it has of its own. The other fields stay the whole
 *  store's. `form` is the same object until something it shows changes. */
export function usePrefsState<S extends PrefGroup>(store: PrefsStore<S>, options?: PrefsStateOptions): {
  values: Record<string, unknown>;
  set: (path: string, value: unknown) => void;
  unset: ReadonlySet<string>;
  auto: ReadonlySet<string>;
  stored: Record<string, unknown>;
  reset: (path?: string) => void;
  setAuto: (path: string, next: boolean) => void;
  scopes: ReadonlyMap<string, PrefScope>;
  setAt: (path: string, value: unknown, at: PrefSelection) => void;
  form: PrefsFormBinding<S>;
} {
  const subscribe = useCallback((onChange: () => void) => store.subscribe(onChange), [store]);
  const values = useSyncExternalStore(subscribe, store.values, store.values);
  const unset = useSyncExternalStore(subscribe, store.unset, store.unset);
  const auto = useSyncExternalStore(subscribe, store.auto, store.auto);
  const stored = useSyncExternalStore(subscribe, store.stored, store.stored);
  const scopes = useSyncExternalStore(subscribe, store.scopes, store.scopes);
  const set = useCallback(
    (path: string, value: unknown) => store.set(path as PrefPath<S>, value as never),
    [store],
  );
  const reset = useCallback((path?: string) => store.reset(path), [store]);
  const setAuto = useCallback((path: string, next: boolean) => store.setAuto(path as PrefPath<S>, next), [store]);
  const setAt = useCallback(
    (path: string, value: unknown, at: PrefSelection) => store.set(path as PrefPath<S>, value as never, { at }),
    [store],
  );
  const isAtReset = useCallback((path: string) => store.isAtReset(path), [store]);
  const isSeveral = useMemo(() => store.layers().length > 1, [store]);
  // `setLayer` may leave a lone layer taking no writes, and give it storage again.
  const isRefusing = () => !isSeveral && [...schemaLeaves(store.schema).leaves.keys()].some((path) => store.blocked(path as PrefPath<S>) !== undefined);
  const namesOnly = useSyncExternalStore(subscribe, isRefusing, isRefusing);
  const isLayered = isSeveral || namesOnly;
  const { selector, option } = options?.scope ?? {};
  const layer = isSeveral ? options?.layer : undefined;
  const reader = useMemo(
    () => (selector === undefined && !isLayered ? undefined : createFormReader(store as unknown as PrefsStore<PrefGroup>, { selector, option, layer, namesOnly })),
    [store, selector, option, layer, isLayered, namesOnly],
  );
  const read = reader ?? NO_FORM;
  const shown = useSyncExternalStore<FormShown | undefined>(read.subscribe, read.shown, read.shown);
  const scope = useFormScope(store.schema, options?.scope, shown ?? NOTHING, reader);
  const whole = useMemo<PrefsFormBinding<S>>(
    () => ({ schema: store.schema, values, onChange: set, auto, onAutoChange: setAuto, onReset: reset, isAtReset, scopes, onChangeAt: setAt, chainOf: store.chainOf, writesTo: store }),
    [store, values, set, auto, setAuto, reset, isAtReset, scopes, setAt],
  );
  const bound = useMemo<PrefsFormBinding<S> | undefined>(() => (reader && shown ? {
    schema: store.schema, values: shown.values, onChange: reader.onChange, auto: shown.auto, onAutoChange: reader.onAutoChange, onReset: reader.onReset,
    isAtReset: reader.isAtReset, scopes: shown.scopes, onChangeAt: reader.onChangeAt, chainOf: store.chainOf, writesTo: store,
    ...(scope ? { scope } : {}), ...(shown.layer ? { layer: shown.layer } : {}),
  } : undefined), [store, reader, shown, scope]);
  const form = bound ?? whole;
  return { values, set, unset, auto, stored, reset, setAuto, scopes, setAt, form };
}
