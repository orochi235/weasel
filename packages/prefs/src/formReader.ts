// What `usePrefsState` binds a form to: everything the form shows of one scope
// of one layer, kept the same object until it changes, and the writes to it.

import { createPart, deepEqual, setOwn } from '@weasel-js/registry';
import { isPrefScope, type PrefGroup, type PrefScope, PREF_ELSE, type PrefSelection } from '@weasel-js/prefs-schema';
import { assignPrefValueAt } from '@weasel-js/prefs-schema/internal';
import { type FormLeaf, formLeaves } from './formLeaf';
import { layerRowsOf, type PrefsFormLayer } from './formLayer';
import { chosenSelectors, type FormChoice, formPlaces } from './formPlace';
import { type PrefScopeRow, scopeRowsOf } from './formScope';
import { leavesUnder } from './layers';
import type { LayerRead } from './layerQueries';
import type { PrefsStore } from './store';

/** What a form bound to a scope or a layer shows. */
export interface FormShown {
  values: Record<string, unknown>;
  auto: ReadonlySet<string>;
  scopes: ReadonlyMap<string, PrefScope>;
  /** The rows of its scope, each `differ` whole; absent for a form bound to none. */
  rows?: ReadonlyMap<string, PrefScopeRow>;
  /** Absent for a store with one layer. */
  layer?: PrefsFormLayer;
}

/** A form's reads and writes at one scope of one layer. */
export interface FormReader {
  subscribe: (changed: () => void) => () => void;
  /** The same object until something it holds changes. */
  shown: () => FormShown;
  onChange: (path: string, value: unknown) => void;
  onAutoChange: (path: string, next: boolean) => void;
  onReset: (path: string) => void;
  isAtReset: (path: string) => boolean;
  onChangeAt: (path: string, value: unknown, at: PrefSelection) => void;
}

const lackingOf = createPart((_store: PrefsStore<PrefGroup>) => new Set<string>());

/** `next`, or `was` where the two hold the same. */
const keptValue = <T>(was: T | undefined, next: T): T => (was !== undefined && deepEqual(was, next) ? was : next);
const keptSet = (was: ReadonlySet<string> | undefined, next: ReadonlySet<string>): ReadonlySet<string> =>
  (was && was.size === next.size && [...next].every((path) => was.has(path)) ? was : next);
/** `next` with each member `was` has the same as, or `was` where that is all of them. */
function keptMap<T>(was: ReadonlyMap<string, T> | undefined, next: ReadonlyMap<string, T>): ReadonlyMap<string, T> {
  if (!was) return next;
  const out = new Map([...next].map(([path, member]) => [path, keptValue(was.get(path), member)]));
  return out.size === was.size && [...out].every(([path, member]) => was.get(path) === member) ? was : out;
}

/** `next` made of the parts of `was` it holds the same of, or `was` itself. */
function keptShown(was: FormShown | undefined, next: FormShown): FormShown {
  if (!was) return next;
  const values = keptValue(was.values, next.values);
  const auto = keptSet(was.auto, next.auto);
  const scopes = keptMap(was.scopes, next.scopes);
  const rows = next.rows && keptMap(was.rows, next.rows);
  let layer = next.layer;
  if (layer) {
    const [layerRows, selection] = [keptMap(was.layer?.rows, layer.rows), keptValue(was.layer?.selection, layer.selection)];
    const isSame = was.layer?.name === layer.name && was.layer.label === layer.label && was.layer.rows === layerRows && was.layer.selection === selection;
    layer = isSame ? was.layer : { ...layer, rows: layerRows, selection };
  }
  if (values === was.values && auto === was.auto && scopes === was.scopes && rows === was.rows && layer === was.layer) return was;
  return { values, auto, scopes, ...(rows ? { rows } : {}), ...(layer ? { layer } : {}) };
}

/** What a form on `choice` shows of `leaves`, which it reads. */
function shownOf(store: PrefsStore<PrefGroup>, places: ReturnType<typeof formPlaces>, leaves: ReadonlyMap<string, FormLeaf>): FormShown {
  const values: Record<string, unknown> = {};
  const auto = new Set<string>();
  const scopes = new Map<string, PrefScope>();
  for (const [path, { value, place }] of leaves) {
    assignPrefValueAt(values, path, value);
    const read = { layer: place.read.layer };
    if (store.isAuto(path as never, read)) auto.add(path);
    const scope = store.scope(path as never, read);
    if (isPrefScope(scope)) scopes.set(path, scope);
  }
  const shown: FormShown = { values, auto, scopes };
  if (places.selector !== undefined) shown.rows = scopeRowsOf(store, places, leaves);
  if (places.layer) {
    const selection: Record<string, string> = {};
    for (const by of chosenSelectors(store.schema)) setOwn(selection, by, store.get(by as never) as string);
    shown.layer = { name: places.layer.name, label: places.layer.label, rows: layerRowsOf(store, places, leaves), selection };
  }
  return shown;
}

/** The {@link FormReader} of `choice` over `store`. Warns once per store of a layer it lacks. */
export function createFormReader(store: PrefsStore<PrefGroup>, choice: FormChoice): FormReader {
  const { layer } = choice;
  const names = store.layers().map(({ name }) => name);
  if (layer !== undefined && names.length > 1 && !names.includes(layer) && !lackingOf(store).has(layer)) {
    lackingOf(store).add(layer);
    console.warn(`[prefs] a form names the layer "${layer}", which the store does not have (${names.join(', ')}); showing the one it writes to`);
  }
  let heard = 0;
  let made: { by: readonly unknown[]; leaves: ReadonlyMap<string, FormLeaf>; places: ReturnType<typeof formPlaces>; shown: FormShown } | undefined;
  /** What the store reads as now. A change of parents is known only from its notice: it may leave every current value alone. */
  const current = () => {
    const by = [heard, store.stored(), store.values(), store.scopes()];
    if (made && by.every((each, i) => each === made!.by[i])) return made;
    const places = formPlaces(store, choice);
    const leaves = formLeaves(store, places);
    made = { by, places, leaves, shown: keptShown(made?.shown, shownOf(store, places, leaves)) };
    return made;
  };
  const leafAt = (path: string): FormLeaf | undefined => current().leaves.get(path);
  /** Writes an edit. One layer of several stores no more than the option written, so a leaf that is auto there is pinned first,
   *  and each option with an auto value of its own keeps it. */
  const write = (path: string, value: unknown, edit: LayerRead | undefined): void => {
    const set = (): void => store.set(path as never, value as never, edit);
    const layer = edit?.layer;
    if (layer === undefined || !store.isAuto(path as never, { layer })) return set();
    store.batch(() => {
      store.setAuto(path as never, false, { layer });
      set();
    });
  };

  return {
    subscribe: (changed) => {
      heard++;
      return store.subscribe(() => {
        heard++;
        changed();
      });
    },
    shown: () => current().shown,
    onChange: (path, value) => {
      const leaf = leafAt(path);
      if (!leaf?.held) write(path, value, leaf?.place.edit);
    },
    onAutoChange: (path, next) => {
      const { selector, asked, layer: on } = current().places;
      if (selector !== undefined && asked !== PREF_ELSE && leafAt(path)?.place.split) return;
      store.setAuto(path as never, next, { layer: on?.name });
    },
    onReset: (path) => {
      const { leaves } = current();
      const under = leavesUnder(leaves.keys(), path);
      if (under.length === 0) return store.reset(path);
      return store.batch(() => {
        for (const each of under) {
          const { place, afterReset } = leaves.get(each)!;
          if (afterReset) store.reset(each, place.reset);
        }
      });
    },
    isAtReset: (path) => {
      const { leaves } = current();
      return leavesUnder(leaves.keys(), path).every((each) => leaves.get(each)!.afterReset === undefined);
    },
    onChangeAt: (path, value, at) => {
      const leaf = leafAt(path);
      // An edit that names the outer selector holding the row is made where it is read.
      if (leaf?.held && !(leaf.heldBy !== undefined && Object.hasOwn(at, leaf.heldBy))) return;
      write(path, value, { ...leaf?.place.edit, at: { ...leaf?.place.edit.at, ...at } });
    },
  };
}
