// Whether a form can edit one of the values a split row opens to. The store's
// own write is made on a copy of the layer's record and read back at every
// option it could reach. Pure: nothing is written.

import { createPart, deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import { isPrefScope, type PrefGroup, type PrefLeaf, PREF_ELSE, prefOverrideOptions, type PrefSelection, repairPrefValue } from '@weasel-js/prefs-schema';
import { declaredSelectorsOf, prefStoredDefault, prefStoredSelectors, selectionWeights } from '@weasel-js/prefs-schema/internal';
import { type FormPlaces, isLeafSelector } from './formPlace';
import type { FormLeaf } from './formLeaf';
import { foldLayers } from './foldLayers';
import { withRecords } from './layerNotices';
import { type HeldSource, sourceOf } from './layerHeld';
import { fittingValue } from './layeredSource';
import { askLayers } from './layerQueries';
import { fitsPrefLeaf, type LayerCache } from './layers';
import { canPinEmpty, leafRecordOf } from './leafRecord';
import { repairedOverridesOf } from './repairedOverrides';
import { scopeGivenBy } from './scopeQueries';
import { isBelow } from './scopeReset';
import { pinnedUnsetHeld, readStored, resolveHeld, resolveSelection, type Snapshot, type SnapshotSource } from './snapshot';
import type { PrefsStore } from './store';
import { ownHeldOf } from './ownWrites';

/** What the tried write writes: a value nothing holds, so that wherever it is read, the write is what put it there. */
const TRIED = Symbol('tried');

/** `source`, reading {@link TRIED} as a value of the leaf's kind. */
const triedIn = createPart((source: SnapshotSource) => createPart((leaf: PrefLeaf): SnapshotSource => {
  const { validators } = source;
  const read = (value: unknown, of: PrefLeaf): unknown =>
    (value === TRIED ? value : fitsPrefLeaf(of, value, validators) ? repairPrefValue(of, value, validators) : undefined);
  return { ...source, validators: { ...validators, [leaf.kind]: read } };
}));

/** One leaf in the form's layer. */
interface Target {
  over: HeldSource;
  path: string;
  leaf: PrefLeaf;
  /** The layer's place in the store, 0 in a store of one. */
  index: number;
  now: Snapshot;
}

function targetOf(store: PrefsStore<PrefGroup>, places: FormPlaces, path: string, leaf: PrefLeaf): Target | undefined {
  const over = sourceOf(store);
  return over && { over, path, leaf, index: places.layer ? places.layers.indexOf(places.layer) : 0, now: over.from(places.layer?.name) };
}

/** The values the layers behind the form's hold. */
const behind = ({ over, path, index }: Target): unknown[] =>
  (over.several?.asked(path, index) ?? []).filter((held) => held.index > index && held.is === 'value').map(({ value }) => value);

/** What the form's layer reads for the leaf once {@link TRIED} is written at `at`, as the form writes an edit. */
function heldAfter(target: Target, at: PrefSelection): unknown {
  const { over, path, leaf, index, now } = target;
  const { source, several } = over;
  const moved = new Map<string, unknown>();
  const copy = {
    ...withRecords(over.caches[index]!, moved),
    set: (name: string, record: unknown) => void moved.set(name, record),
    edit: (name: string, record: unknown) => void moved.set(name, record),
    delete: (name: string) => void moved.set(name, undefined),
  } as unknown as LayerCache;
  const edits = over.editsOf(copy, index);
  if (several && now.auto.has(path)) edits.setAuto(path, leaf, false);
  edits.set(path, leaf, TRIED, { at });

  const record = leafRecordOf(source, leaf, copy.get(path));
  const stored = record.is === 'value' ? record.value : undefined;
  const tried = triedIn(source)(leaf);
  if (!several) return readStored(tried, leaf, stored, () => pinnedUnsetHeld(source, leaf));
  return foldLayers([fittingValue(tried, leaf, stored), ...behind(target)], pinnedUnsetHeld(source, leaf), repairedOverridesOf(leaf, source.validators), source.chainOf, prefStoredDefault(leaf));
}

/** Adds to `named` the options `held` is split by, under each selector's path. */
function nameOptions(named: Map<string, Set<string>>, held: unknown): void {
  if (!isPrefScope(held)) return;
  const options = named.get(held.$by) ?? new Set();
  named.set(held.$by, options);
  for (const [option, member] of Object.entries(held.$in)) {
    options.add(option);
    nameOptions(named, member);
  }
  nameOptions(named, held[PREF_ELSE]);
}

/** For each selector that splits any of `held`, or that the leaf declares, the options with a value there and the shared
 *  one. Every other option reads as one of them does. */
function optionsIn({ over, leaf }: Target, held: readonly unknown[]): Map<string, Set<string>> {
  const named = new Map<string, Set<string>>();
  for (const each of held) nameOptions(named, each);
  for (const by of declaredSelectorsOf(leaf) ?? []) {
    const list = repairedOverridesOf(leaf, over.source.validators)(by);
    named.set(by, new Set([...(named.get(by) ?? []), ...(list ? prefOverrideOptions(list) : [])]));
  }
  for (const options of named.values()) options.add(PREF_ELSE);
  return named;
}

/** Walks the choices with a single selection, which is valid until the next step. */
function* choicesOf(named: ReadonlyMap<string, ReadonlySet<string>>): Iterable<PrefSelection> {
  const selectors = [...named];
  const at: Record<string, string> = {};
  function* choose(depth: number): Iterable<PrefSelection> {
    const axis = selectors[depth];
    if (axis === undefined) {
      yield at;
      return;
    }
    const [by, options] = axis;
    for (const option of options) {
      setOwn(at, by, option);
      yield* choose(depth + 1);
    }
  }
  yield* choose(0);
}

function withOption(at: PrefSelection, by: string, option: string): PrefSelection {
  const out: Record<string, string> = { ...at };
  setOwn(out, by, option);
  return out;
}

/** What the layer reads now, without the edit, in the parts an edit could change. */
const heldNow = (target: Target): { stored: unknown; held: readonly unknown[] } => {
  const { over, path, leaf, index, now } = target;
  const { stored } = ownHeldOf(over.source, leaf, over.caches[index]!.get(path));
  return { stored, held: [now.held.get(path), stored, scopeGivenBy(over.source, leaf)] };
};

/** Whether `at`, at an option below the form's, reads a value of that option's own, which an edit of the form's must
 *  leave: one in the form's layer or the schema, or one that turning auto off keeps. */
function readsApart(store: PrefsStore<PrefGroup>, places: FormPlaces, target: Target, stored: unknown, at: PrefSelection): boolean {
  const { over: { source }, path, leaf, now } = target;
  const { chainOf } = source;
  const [selector, layer] = [places.selector!, places.layer?.name];
  const isPast = (option: string | undefined): boolean => option !== undefined && isBelow(chainOf, selector, option, places.option);
  const lists = repairedOverridesOf(leaf, source.validators);
  const isPastIn = (held: readonly unknown[]): boolean =>
    isPast(getOwn(askLayers(held, scopeGivenBy(source, leaf), resolveSelection(source, now.selectorsHeld, at), lists, chainOf).reached, selector));

  const { from, at: came, layer: supplier } = store.origin(path as never, { at, layer });
  if (isPast(getOwn(came, selector))) {
    if (from === 'auto') return true;
    if (!places.layered) return true;
    if (supplier !== undefined) return supplier === layer;
    // The schema's value, at an option that a layer behind may be the only one to name.
    return isPastIn([]) || isPastIn([stored]);
  }
  if (from !== 'auto') return false;
  if (places.layered) return isPastIn([]);
  // One layer's first write keeps a plain auto value only at an option a list proposes one for.
  const auto = leaf.auto?.value;
  const list = lists(selector);
  if (auto === undefined || isPrefScope(auto) || !list || Array.isArray(list)) return false;
  const proposed = prefOverrideOptions(list);
  const asked = getOwn(at, selector)!;
  return (chainOf?.(selector, asked) ?? [asked]).some((option) => isPast(option) && proposed.includes(option));
}

/**
 * Whether an edit the form makes of the leaf's value at `at` is read back there, and changes what no option of the form's
 * selector reads but its own and those that follow it, under any option of the other selectors.
 */
export function canEditMember(store: PrefsStore<PrefGroup>, places: FormPlaces, path: string, { place, held }: FormLeaf, at: PrefSelection): boolean {
  const { selector, option, layer } = places;
  if (store.blocked(path as never, { layer: layer?.name })) return false;
  if (selector === undefined) return true;
  if ((held && held.why !== 'selector') || (getOwn(at, selector) ?? option) !== option) return false;
  const target = targetOf(store, places, path, place.leaf);
  if (!target) return false;
  const { source } = target.over;
  const before = heldNow(target);
  const after = heldAfter(target, { ...place.edit.at, ...at });
  const reading = (value: unknown, under: PrefSelection): unknown =>
    resolveHeld(source, place.leaf, value, selectionWeights(resolveSelection(source, target.now.selectorsHeld, under)));

  const asked = withOption(at, selector, option);
  if (reading(after, asked) !== TRIED) return false;
  const named = optionsIn(target, [...before.held, after]);
  named.set(selector, new Set([...(named.get(selector) ?? [PREF_ELSE])].filter((id) => id !== option)));
  for (const each of choicesOf(named)) {
    const [was, is] = [reading(before.held[0], each), reading(after, each)];
    if (deepEqual(was, is)) continue;
    if (!isBelow(source.chainOf, selector, getOwn(each, selector)!, option) || readsApart(store, places, target, before.stored, each)) return false;
  }
  return true;
}

/**
 * What the answers of {@link canEditMember} turn on: two that hold the same answer alike. A form asks for none of a leaf that
 * no selector splits beside its own, whose one answer is no while a write to it is blocked. Else it is yes, unless an option
 * may read as nothing that the edit can't leave so: only a pref that can't be pinned empty has those, while it is auto. So
 * any other such leaf is told by the block alone, which reads no option of it.
 */
export function memberGrounds(store: PrefsStore<PrefGroup>, places: FormPlaces, path: string, formLeaf: FormLeaf): unknown {
  const { leaf } = formLeaf.place;
  const target = targetOf(store, places, path, leaf);
  if (!target) return undefined;
  const { over, index, now } = target;
  const isBlocked = store.blocked(path as never, { layer: places.layer?.name }) !== undefined;
  const mayBlank = !canPinEmpty(leaf) && now.auto.has(path);
  const record = leafRecordOf(over.source, leaf, over.caches[index]!.get(path));
  const splits = [now.held.get(path), record.is === 'value' ? record.value : undefined, scopeGivenBy(over.source, leaf)];
  const selectors = new Set([...(declaredSelectorsOf(leaf) ?? []), ...splits.flatMap((each) => [...prefStoredSelectors(each)])]);
  if (!mayBlank && [...selectors].every((by) => by === places.selector)) return isBlocked;
  const { stored, held } = heldNow(target);
  const chainOf = store.chainOf;
  const followed = [...optionsIn(target, held)].map(([by, options]) => [by, [...options, ...(by === places.selector ? [places.option] : [])].map((id) => [id, chainOf?.(by, id)])]);
  const current = [...selectors].map((by) => [by, isLeafSelector(store.schema, by) ? store.get(by as never) : undefined]);
  return [isBlocked, stored, held[0], behind(target), now.auto.has(path), followed, current];
}
