// What a form bound to one scope of one layer reads at each leaf: the value,
// where it comes from, what a reset would leave, and whether an edit would be
// read back. Pure: `formPlace` says where each is read and written.

import { getOwn } from '@weasel-js/registry';
import { type PrefEnum, type PrefGroup, type PrefLeaf, PREF_ELSE, prefOverrideOptions, prefOverridesOf, prefScopedDefault, isPrefScope } from '@weasel-js/prefs-schema';
import { prefOverridesLookup, prefScopeSupplier } from '@weasel-js/prefs-schema/internal';
import { type FormPlaces, isLeafSelector, type LeafPlace } from './formPlace';
import { marksAuto, splitInLayer } from './layerHeld';
import type { PrefReading } from './layerQueries';
import { canPinEmpty } from './leafRecord';
import type { PrefsStore } from './store';
import type { PrefOrigin } from './scopeQueries';

/** Why a row can't be edited in the form's scope. */
export type PrefScopeHeld =
  /** A closed list leaves the form's option out, or its selector has no such option: `option` is the one whose value it reads,
   *  `PREF_ELSE` for the shared one. */
  | { why: 'unlisted'; option: string }
  /** The leaf is auto, and an edit below the shared value would pin it for every option. */
  | { why: 'auto' }
  /** `option`, the current one of a selector the leaf is split by first or one that follows, holds its own value, stored or
   *  proposed: an edit would not be read. Both are names, as shown. */
  | { why: 'selector'; selector: string; option: string };

/** What a form reads at one leaf. */
export interface FormLeaf extends PrefReading {
  place: LeafPlace;
  /** The option the value comes from, `PREF_ELSE` for the shared one. */
  from: string;
  /** Whether a reset in the form would take nothing away. */
  isAtReset: boolean;
  /** What the form reads after a reset, where one is offered. */
  afterReset?: PrefReading;
  held?: PrefScopeHeld;
}

/** Whether the origin comes from what the form's layer stores. */
export function suppliedHere(store: PrefsStore<PrefGroup>, places: FormPlaces, path: string, origin: PrefOrigin): boolean {
  if (places.layered) return origin.layer !== undefined && origin.layer === places.layer?.name;
  if (origin.from === 'auto') return places.layer !== undefined && marksAuto(store, path, places.layer.name);
  return origin.from === 'value';
}

/** The label of the option or group `id` of the enum at `selector`; the id for any other. */
export function optionLabel(schema: Pick<FormPlaces, 'leaves'>, selector: string, id: string): string {
  const leaf = schema.leaves.get(selector) as PrefEnum | undefined;
  const labeled = [...(leaf?.options ?? []), ...(leaf?.groups ?? [])].find(({ value }) => value === id);
  return labeled?.label ?? id;
}

/** What the first edit of an auto leaf that computes nothing is made on top of, in a store with one layer: its split default. */
const pinnedOnto = (store: PrefsStore<PrefGroup>, path: string, leaf: PrefLeaf): unknown =>
  (store.isAuto(path as never) && store.get(path as never) === undefined && !canPinEmpty(leaf) ? prefScopedDefault(leaf) : undefined);

/** The option of an outer selector that an edit of the leaf at the form's place would be hidden behind: the nearest of each
 *  selector's current one and those it follows to hold a value there, or to be given one by the schema. */
function outerHolding(store: PrefsStore<PrefGroup>, path: string, place: LeafPlace, layered: boolean): { selector: string; option: string } | undefined {
  const { leaf, split, read } = place;
  const { outer } = split!;
  if (outer.length === 0) return undefined;
  const { layer } = place.edit;
  const lists = prefOverridesLookup(leaf);
  const currentOf = (by: string): string | undefined =>
    getOwn(read.at!, by) ?? (isLeafSelector(store.schema, by) ? (store.get(by as never, { at: read.at }) as string) : undefined);

  // Where the schema's own walk ends, one layer of several stops.
  const given = new Map<string, string>();
  let schema: unknown = layered ? prefScopedDefault(leaf) : undefined;
  while (isPrefScope(schema)) {
    const supplier = prefScopeSupplier(schema, currentOf(schema.$by), lists, store.chainOf);
    given.set(schema.$by, supplier.option);
    schema = supplier.value;
  }
  // A write splits a value as the leaf declares, so one split otherwise holds nothing apart for the option of a selector.
  let held: unknown = layered ? splitInLayer(store, path, layer!) : store.scope(path as never) ?? pinnedOnto(store, path, leaf);
  for (const by of outer) {
    const current = currentOf(by);
    const list = prefOverridesOf(leaf, by);
    const listed = list && prefOverrideOptions(list);
    for (const id of current === undefined ? [] : store.chainOf?.(by, current) ?? [current]) {
      if (listed && !listed.includes(id)) continue;
      if ((listed && !Array.isArray(list)) || given.get(by) === id || (isPrefScope(held) && held.$by === by && Object.hasOwn(held.$in, id))) return { selector: by, option: id };
    }
    held = isPrefScope(held) && held.$by === by ? held[PREF_ELSE] : undefined;
  }
  return undefined;
}

/** Why the leaf can't be edited at the option the form is on, for one its selector splits. */
function heldAt(store: PrefsStore<PrefGroup>, places: FormPlaces, path: string, place: LeafPlace, from: string): Pick<FormLeaf, 'held'> {
  const { selector, asked, option } = places;
  const list = prefOverridesOf(place.leaf, selector!);
  if (asked !== PREF_ELSE && (asked !== option || (list && !prefOverrideOptions(list).includes(asked)))) return { held: { why: 'unlisted', option: from } };
  if (option !== PREF_ELSE && store.isAuto(path as never, { layer: place.read.layer })) return { held: { why: 'auto' } };
  const outer = outerHolding(store, path, place, places.layered);
  if (!outer) return {};
  const name = places.leaves.get(outer.selector)?.name ?? outer.selector;
  return { held: { why: 'selector', selector: name, option: optionLabel(places, outer.selector, outer.option) } };
}

/** Where a form at `places` reads, writes, and resets the leaf at `path`. Auto is a state of the whole leaf, so a reset of the
 *  shared value takes away the mark a layer holds, as its toggle does. */
function placeIn(store: PrefsStore<PrefGroup>, places: FormPlaces, path: string, leaf: PrefLeaf): LeafPlace {
  const place = places.placeOf(path, leaf);
  const { asked, layer } = places;
  return place.split && layer && asked === PREF_ELSE && marksAuto(store, path, layer.name) ? { ...place, reset: { layer: layer.name } } : place;
}

/** What a form at `places` reads of the leaf at `path`. */
export function formLeaf(store: PrefsStore<PrefGroup>, places: FormPlaces, path: string, leaf: PrefLeaf): FormLeaf {
  const place = placeIn(store, places, path, leaf);
  const now: PrefReading = { value: store.get(path as never, place.read), origin: store.origin(path as never, place.read) };
  const from = (places.selector !== undefined && place.split ? getOwn(now.origin.at, places.selector) : undefined) ?? PREF_ELSE;
  const held = place.split ? heldAt(store, places, path, place, from) : {};
  // An option the leaf can hold nothing for has nothing to take away; a reset there would reach the one it reads.
  const isAtReset = !place.reset || held.held?.why === 'unlisted' || store.isAtReset(path, place.reset);
  const out: FormLeaf = { ...now, place, from, isAtReset, ...held };
  if (isAtReset || out.held) return out;
  return { ...out, afterReset: store.resetReading(path as never, { ...place.reset, readAt: place.read.at }) };
}

/** What a form at `places` reads of every leaf, by its path. */
export const formLeaves = (store: PrefsStore<PrefGroup>, places: FormPlaces): ReadonlyMap<string, FormLeaf> =>
  new Map([...places.leaves].map(([path, leaf]) => [path, formLeaf(store, places, path, leaf)]));
