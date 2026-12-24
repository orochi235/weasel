import type { Endless } from '@weasel-js/quantity';
import { getOwn, matchQuery, setOwn } from '@weasel-js/registry';
import { prefAliasedLeaf, prefAliasName, prefAliasTarget, type PrefAlias } from './alias';
import type { PrefGroup, PrefSection } from './groups';
import { prefChildrenOf, prefLeafLacks, prefVariantsOf } from './lacks';
import type { PrefList } from './list';
import type { PrefMap } from './map';
import type { PrefLeaf, PrefNumber, PrefObject } from './schema';
import type { PrefUnion } from './union';
import { isPrefLinearUnit, resolvePrefUnit } from './unit';

/**
 * A number leaf's bounds in the unit it is displayed in.
 *
 * Only what the leaf declares converts: an omitted bound has no stored
 * counterpart to put through the conversion, and its fallback — 0..100 for a
 * slider's track, a step of 1 — is a display-space number already. `min` and
 * `max` are points, so they convert the way the value does; `step` is a
 * distance, and a unit with an offset maps zero somewhere else, so converting
 * it as a point would scale it wrong: a linear unit's is divided by its `scale` alone; a nonlinear unit's is measured where the
 * leaf sits (`nonlinearStep`); under a unit's `places` it is rounded
 * up to the smallest step that changes the shown value; `stops` are points. Under `places`, `min` rounds up
 * and `max` down, so no shown bound stores past the leaf's, and a stop stays within the shown bounds. A decreasing conversion swaps which end is the lower
 * one, which end is `endless`, and the order of `stops`, which come out ascending as the bounds do.
 */
export function prefDisplayBounds(
  p: PrefNumber,
): { min?: number; max?: number; step: number; endless?: Endless; stops?: readonly number[] } {
  const ends = p.endless === undefined ? {} : { endless: p.endless };
  if (!p.unit) return { min: p.min, max: p.max, step: p.step ?? 1, ...ends, ...(p.stops ? { stops: shownStops(p.stops, (v) => v, p.min, p.max) } : {}) };
  const { toDisplay, toDisplayExact, fromDisplay, places } = resolvePrefUnit(p.unit);
  const backward = decreasing(p, toDisplayExact);
  const [low, high] = backward ? [p.max, p.min] : [p.min, p.max];
  const keepsMin = (shown: number): boolean => p.min === undefined || fromDisplay(shown) >= p.min;
  const keepsMax = (shown: number): boolean => p.max === undefined || fromDisplay(shown) <= p.max;
  let min = low === undefined ? undefined : shownBound(toDisplayExact(low), places, Math.ceil, backward ? keepsMax : keepsMin);
  let max = high === undefined ? undefined : shownBound(toDisplayExact(high), places, Math.floor, backward ? keepsMin : keepsMax);
  // A range narrower than one shown place has no shown bounds inside it.
  if (min !== undefined && max !== undefined && min > max) [min, max] = [toDisplayExact(low!), toDisplayExact(high!)];
  const step = p.step === undefined ? 1 : displayStep(isPrefLinearUnit(p.unit) ? Math.abs(p.step / p.unit.scale) : nonlinearStep(p, p.step, toDisplayExact), places);
  const flip = { min: 'max', max: 'min', both: 'both' } as const;
  const endless = backward && p.endless !== undefined ? flip[p.endless] : p.endless;
  const stops = p.stops && shownStops(p.stops, toDisplay, min, max);
  return {
    min,
    max,
    step,
    ...(endless === undefined ? {} : { endless }),
    ...(stops ? { stops } : {}),
  };
}

/** `stops` converted by `toDisplay`, held to `min` and `max` and in ascending order. */
function shownStops(stops: readonly number[], toDisplay: (stored: number) => number, min?: number, max?: number): number[] {
  return stops.map((stop) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, toDisplay(stop)))).sort((a, b) => a - b);
}

/** Whether `exact` runs backward where the leaf sits: measured across its bounds, else outward from its `default`, else
 *  inward from a lone bound, else at stored 0 and 1, the first of those it converts to a finite, nonzero distance. */
function decreasing(p: PrefNumber, exact: (stored: number) => number): boolean {
  if (p.unit && isPrefLinearUnit(p.unit)) return p.unit.scale < 0;
  const step = Math.abs(p.step ?? 1) || 1;
  const across = p.min === undefined || p.max === undefined ? 0 : direction(exact, p.min, p.max);
  const found = across || directionNear(exact, p.default, step) || directionNear(exact, p.min, step)
    || directionNear(exact, p.max, -step) || direction(exact, 0, 1);
  return found < 0;
}

/** 1 where `exact` rises from the lesser of `from` and `to` to the greater, -1 where it falls, and 0 where its values
 *  there are equal or not finite. */
function direction(exact: (stored: number) => number, from: number, to: number): number {
  const d = exact(to) - exact(from);
  return Number.isFinite(d) ? Math.sign(d) * Math.sign(to - from) : 0;
}

/** {@link direction} within `step` of `at`, over the shortest of a few distances that shows one: a long one can cross a
 *  pole and read backward, and a short one can fall inside a rounding unit's plateau. Where `at` converts to nothing
 *  finite, both ends are taken inside the span. */
function directionNear(exact: (stored: number) => number, at: number | undefined, step: number): number {
  if (at === undefined) return 0;
  const ended = Number.isFinite(exact(at));
  const near = Math.sign(step) * Math.min(Math.abs(step), Math.abs(at) || Infinity);
  for (const by of [near / 1024, near / 64, near / 8, near / 2, near, step]) {
    const found = direction(exact, ended ? at : at + by / 2, at + by);
    if (found !== 0) return found;
  }
  return 0;
}

/** A nonlinear unit's `step` has no one display size: it is measured at the leaf's `default`, else at an end, and
 *  left as declared where none of those converts to a finite distance (a decibel unit at a stored 0). */
function nonlinearStep(p: PrefNumber, step: number, exact: (stored: number) => number): number {
  const spans: [number | undefined, number][] = [[p.default, p.default! + step], [p.min, p.min! + step], [p.max, p.max! - step]];
  for (const [at, to] of spans) {
    if (at === undefined) continue;
    const d = Math.abs(exact(to) - exact(at));
    if (Number.isFinite(d) && d > 0) return d;
  }
  return step;
}

/** `exact` rounded by `round` to a whole number of the last place `places` shows, or to the nearest one where `keeps`
 *  says it stores within the leaf's bound: converting a bound under an offset can miss it by more than binary dust. */
function shownBound(exact: number, places: number | undefined, round: (n: number) => number, keeps: (shown: number) => boolean): number {
  if (places === undefined || !Number.isFinite(exact)) return exact;
  const quantum = 10 ** -places;
  const shownAt = (quanta: number): number => Number((quanta * quantum).toFixed(places));
  const nearest = shownAt(Math.round(exact / quantum));
  return keeps(nearest) ? nearest : shownAt(wholeBy(exact / quantum, round));
}

/** `exact` rounded up to a whole number of the last place `places` shows, so a step always changes what is shown. */
function displayStep(exact: number, places: number | undefined): number {
  if (places === undefined) return exact;
  const quantum = 10 ** -places;
  const quanta = Math.max(1, wholeBy(exact / quantum, Math.ceil));
  return Number((quanta * quantum).toFixed(places));
}

/** `n` rounded by `round`, or the whole number it misses only by binary dust (1.1 / 0.1 = 11.000000000000002): a few
 *  units in its last place, so a real difference however small still rounds. */
function wholeBy(n: number, round: (n: number) => number): number {
  const near = Math.round(n);
  return Math.abs(n - near) <= Math.abs(n) * 16 * Number.EPSILON ? near : round(n);
}

/** Distinguishes a leaf from a group or a section while walking a schema tree. */
export function isPrefLeaf(node: PrefLeaf | PrefGroup | PrefSection): node is PrefLeaf {
  return 'kind' in node;
}

const VALUELESS: ReadonlySet<string> = new Set(['action', 'actions', 'alias', 'label', 'separator']);

/** Whether a leaf has a value to store: an `action` is a button and holds none, nor does an `actions` run of them, an `alias` shows another leaf's,
 *  and a `label` and a `separator` are text and a rule. */
export function prefHoldsValue(leaf: PrefLeaf): boolean {
  return !VALUELESS.has(leaf.kind);
}

/** Distinguishes a section, whose key adds nothing to a path, from a group, whose key is a segment. */
export function isPrefSection(node: PrefLeaf | PrefGroup | PrefSection): node is PrefSection {
  return !isPrefLeaf(node) && 'members' in node;
}

/**
 * Every leaf under a section's `members` or an object leaf's `children`, in
 * schema order, by its own key: the sections between contribute nothing.
 * That key is the leaf's whole address, so two leaves sharing one throw, in
 * whichever sections they sit.
 */
export function prefSectionLeaves(members: PrefSection['members']): [key: string, leaf: PrefLeaf][] {
  const leaves = sectionLeavesUnchecked(members);
  const keys = new Set<string>();
  for (const [key] of leaves) {
    if (keys.has(key)) {
      throw new Error(`[prefs] two leaves under one section share the key "${key}", which is all of a section member's path; rename one, or make it an alias of the other`);
    }
    keys.add(key);
  }
  return leaves;
}

/** {@link prefSectionLeaves} without the check for a shared key: what a schema editor reads, which opens a schema with
 *  one in order to repair it. */
export function sectionLeavesUnchecked(members: PrefSection['members']): [key: string, leaf: PrefLeaf][] {
  return Object.entries(members).flatMap(([key, child]): [string, PrefLeaf][] => {
    if (!isPrefLeaf(child)) return sectionLeavesUnchecked(child.members);
    refuseSectionMark(key);
    return [[key, child]];
  });
}

/** Throws for a key a value path would hold that begins as a section's path does (`prefSectionPath`), which no
 *  value path may equal. */
function refuseSectionMark(key: string): void {
  if (key.startsWith('#')) throw new Error(`[prefs] schema key "${key}" starts with "#", which marks a section's path`);
}

/** Throws for a field anywhere in `leaf`'s value whose key begins as a section's path does. */
function refuseMarkedFields(leaf: PrefLeaf): void {
  if (leaf.kind === 'object') {
    for (const [, field] of prefSectionLeaves(prefChildrenOf(leaf as PrefObject))) refuseMarkedFields(field);
  } else if (leaf.kind === 'union') {
    for (const variant of Object.values(prefVariantsOf(leaf as PrefUnion))) refuseMarkedFields(variant);
  } else if (leaf.kind === 'list' || leaf.kind === 'map') {
    const { item } = leaf as Partial<PrefList | PrefMap>;
    if (item !== undefined) refuseMarkedFields(item);
  }
}

/**
 * The leaf whose value lives at `path`, as the schema's own shape builds
 * paths: a segment per key under a {@link PrefGroup}, the leaf's own key
 * under a {@link PrefSection}. `undefined` for a path that names a group, a
 * field inside an `object` leaf, or nothing.
 */
export function prefLeafAt(schema: PrefGroup | PrefSection, path: string): PrefLeaf | undefined {
  if (isPrefSection(schema)) return prefSectionLeaves(schema.members).find(([key]) => key === path)?.[1];
  return leafAtUnchecked(schema, path);
}

/** {@link prefLeafAt}, the first of any leaves sharing the key where {@link sectionLeavesUnchecked} would list them. */
export function leafAtUnchecked(schema: PrefGroup | PrefSection, path: string): PrefLeaf | undefined {
  if (isPrefSection(schema)) return sectionLeavesUnchecked(schema.members).find(([key]) => key === path)?.[1];
  let node: PrefLeaf | PrefGroup = schema;
  for (const seg of path.split('.')) {
    if (isPrefLeaf(node) || !Object.hasOwn(node.children, seg)) return undefined;
    node = node.children[seg]!;
  }
  return isPrefLeaf(node) ? node : undefined;
}

/** Get the value at a dotted path inside a nested value tree. Returns
 *  `undefined` when a segment is missing or hits a non-object. */
export function prefValueAt(values: unknown, path: string): unknown {
  let cur: unknown = values;
  for (const seg of path.split('.')) {
    if (cur == null || typeof cur !== 'object' || !Object.hasOwn(cur, seg)) return undefined;
    cur = (cur as Record<string, unknown>)[seg];
  }
  return cur;
}

/** An object leaf's fields without the `hidden` ones, and without the sections that leaves empty (unless `keepEmpty`). */
function visibleFields(fields: PrefObject['children'], keepEmpty: boolean): PrefObject['children'] {
  const out: PrefObject['children'] = {};
  for (const [key, child] of Object.entries(fields)) {
    if (isPrefLeaf(child)) {
      const kept = visiblePrefSubtree(child, false, keepEmpty);
      if (kept) setOwnPrefValue(out, key, kept);
      continue;
    }
    const members = visibleFields(child.members, keepEmpty);
    if (Object.keys(members).length > 0 || keepEmpty) setOwnPrefValue(out, key, { ...child, members });
  }
  return out;
}

/** `leaf` without the hidden fields of an object, of a union's variants, or of a list's or a map's item. The item
 *  itself is kept even when hidden, being the shape of the entries rather than a row. */
function visibleInside(leaf: PrefLeaf, keepEmpty: boolean): PrefLeaf {
  // Kept as declared, so what draws it can still name what it lacks.
  if (prefLeafLacks(leaf) !== undefined) return leaf;
  if (leaf.kind === 'object') return { ...leaf, children: visibleFields((leaf as PrefObject).children, keepEmpty) } as PrefLeaf;
  if (leaf.kind === 'union') {
    const variants: PrefUnion['variants'] = {};
    for (const [key, variant] of Object.entries((leaf as PrefUnion).variants)) {
      setOwnPrefValue(variants, key, { ...variant, children: visibleFields(prefChildrenOf(variant), keepEmpty) });
    }
    return { ...leaf, variants } as PrefLeaf;
  }
  if (leaf.kind !== 'list' && leaf.kind !== 'map') return leaf;
  const { item } = leaf as Partial<PrefList | PrefMap>;
  return item === undefined ? leaf : ({ ...leaf, item: visibleInside(item, keepEmpty) } as PrefLeaf);
}

/**
 * Recursively drop `hidden` leaves (unless `showHidden`), the hidden fields
 * of an object, a union's variants, and a list's or a map's item among them, pruning groups
 * that end up empty (unless `keepEmpty`). Returns null when the entire
 * subtree is pruned. The result is a group or a leaf as `node` is, but not
 * the type of `node` itself, whose keys may be gone.
 */
export function visiblePrefSubtree(node: PrefGroup, showHidden: boolean, keepEmpty?: boolean): PrefGroup | null;
export function visiblePrefSubtree(node: PrefLeaf, showHidden: boolean, keepEmpty?: boolean): PrefLeaf | null;
export function visiblePrefSubtree(node: PrefLeaf | PrefGroup, showHidden: boolean, keepEmpty?: boolean): PrefLeaf | PrefGroup | null;
export function visiblePrefSubtree(node: PrefLeaf | PrefGroup, showHidden: boolean, keepEmpty = false): PrefLeaf | PrefGroup | null {
  if (isPrefLeaf(node)) {
    if (node.hidden && !showHidden) return null;
    return showHidden ? node : visibleInside(node, keepEmpty);
  }
  const children: Record<string, PrefLeaf | PrefGroup> = {};
  for (const [key, child] of Object.entries(node.children)) {
    const kept = visiblePrefSubtree(child, showHidden, keepEmpty);
    if (kept) setOwnPrefValue(children, key, kept);
  }
  if (Object.keys(children).length === 0 && !keepEmpty) return null;
  return { ...node, children };
}

/** The record holding the schema version the stored values were written at.
 *  Reserved: no top-level schema key may take its name. */
export const VERSION_RECORD = '$version';

/** Whether `key` is a canonical array index, which every object enumerates first, in numeric order. */
const isArrayIndexKey = (key: string): boolean => /^(?:0|[1-9]\d{0,9})$/.test(key) && Number(key) < 2 ** 32 - 1;

/** Every leaf under `schema`, by dotted path, in schema order. A group's key
 *  is a segment; {@link prefSectionLeaves} is the walk for a section. */
export function prefLeaves(schema: PrefGroup): Map<string, PrefLeaf> {
  const out = new Map<string, PrefLeaf>();
  const walk = (group: PrefGroup, prefix: string): void => {
    for (const [key, child] of Object.entries(group.children)) {
      if (key.includes('.')) {
        throw new Error(`[prefs] schema key "${key}" contains "."; group keys are path segments`);
      }
      if (key === '') throw new Error('[prefs] schema key "" is empty; group keys are path segments, and an empty one names the root');
      if (isArrayIndexKey(key)) {
        throw new Error(`[prefs] schema key "${key}" is an integer; object key order cannot place it among its siblings`);
      }
      if (prefix === '' && key === VERSION_RECORD) {
        throw new Error(`[prefs] schema key "${VERSION_RECORD}" is reserved`);
      }
      refuseSectionMark(key);
      const path = prefix === '' ? key : `${prefix}.${key}`;
      if (!isPrefLeaf(child)) walk(child, path);
      else {
        refuseMarkedFields(child);
        out.set(path, child);
      }
    }
  };
  walk(schema, '');
  return out;
}

/** Set `key` on `tree` itself. Plain assignment to `__proto__` replaces the
 *  tree's prototype instead, and a schema key or a record name may be one. */
export function setOwnPrefValue(tree: Record<string, unknown>, key: string, value: unknown): void {
  setOwn(tree, key, value);
}

/** Set `value` at the dotted `path` in `root` itself, creating missing branches and replacing a branch that holds no object. */
export function assignPrefValueAt(root: Record<string, unknown>, path: string, value: unknown): void {
  writeAt(root, path, value);
}

/** {@link assignPrefValueAt}, but where `made` is given, a branch not in it is copied, and the copy added, before
 *  anything is written in it. */
function writeAt(root: Record<string, unknown>, path: string, value: unknown, made?: Set<object>): void {
  const parts = path.split('.');
  let cursor = root;
  for (const part of parts.slice(0, -1)) {
    const branch = getOwn(cursor, part);
    const held = typeof branch === 'object' && branch !== null;
    if (!held || (made && !made.has(branch))) {
      const fresh = Array.isArray(branch) ? [...branch] : held ? { ...branch } : {};
      made?.add(fresh);
      setOwnPrefValue(cursor, part, fresh);
    }
    cursor = getOwn(cursor, part) as Record<string, unknown>;
  }
  setOwnPrefValue(cursor, parts[parts.length - 1]!, value);
}

/** Values keyed by dotted path, as `PrefsBar` and `BarMenu` take them, as the
 *  nested tree `PrefsForm` reads: the inverse of {@link flattenPrefValues}. A value is put in as it is, and a path
 *  under it writes in a copy, so `values` is never changed. */
export function nestPrefValues(values: Readonly<Record<string, unknown>> | undefined): Record<string, unknown> {
  const tree: Record<string, unknown> = {};
  const made = new Set<object>([tree]);
  for (const [path, value] of Object.entries(values ?? {})) writeAt(tree, path, value, made);
  return tree;
}

/** Each of `schema`'s leaves that can hold a value and has one in `tree`, as a path and
 *  that value — the inverse of building a tree from per-leaf records. */
export function flattenPrefValues(schema: PrefGroup, tree: unknown): [string, unknown][] {
  const out: [string, unknown][] = [];
  for (const [path, leaf] of prefLeaves(schema)) {
    if (!prefHoldsValue(leaf)) continue;
    const value = prefValueAt(tree, path);
    if (value !== undefined) out.push([path, value]);
  }
  return out;
}

/** Whether one leaf answers to a filter query, by name, description, path or tag. */
function prefLeafMatches(pref: PrefLeaf, path: string, query: string): boolean {
  return matchQuery(query, { text: [pref.name, pref.description, path], tags: pref.tags }) !== null;
}

/**
 * Drop every leaf that does not answer to `query`, pruning groups left empty.
 * A group whose own name or tag matches keeps all of its leaves. An empty or
 * whitespace query matches everything.
 *
 * An alias answers as the row it draws: its target's name and description
 * where it gives none, and `Alias` where it gives no name and shows nothing. That target is looked for in `over`, and in `node`
 * without it; pass the whole schema when `node` is a part of it.
 *
 * A leaf comes back as it was; a group comes back as a `PrefGroup`, since the keys its own type names may be gone.
 */
export function filterPrefSubtree(node: PrefGroup, query: string, path?: string, over?: PrefGroup | PrefSection): PrefGroup | null;
export function filterPrefSubtree<T extends PrefLeaf>(node: T, query: string, path?: string, over?: PrefGroup | PrefSection): T | null;
export function filterPrefSubtree(node: PrefLeaf | PrefGroup, query: string, path?: string, over?: PrefGroup | PrefSection): PrefLeaf | PrefGroup | null;
export function filterPrefSubtree(node: PrefLeaf | PrefGroup, query: string, path = '', over?: PrefGroup | PrefSection): PrefLeaf | PrefGroup | null {
  const q = query.trim().toLowerCase();
  if (q === '') return node;
  const within = over ?? (isPrefLeaf(node) ? undefined : node);
  const find = (p: string): PrefLeaf | undefined => within && prefLeafAt(within, p);
  if (isPrefLeaf(node)) {
    const alias = node.kind === 'alias' ? (node as PrefAlias) : undefined;
    const target = alias && prefAliasTarget(alias, find);
    const drawn = alias === undefined ? node : target ? prefAliasedLeaf(alias, target.leaf) : { ...alias, name: prefAliasName(alias) };
    return prefLeafMatches(drawn, path, q) ? node : null;
  }
  if (matchQuery(q, { text: [node.name], tags: node.tags }) !== null) return node;
  const children: Record<string, PrefLeaf | PrefGroup> = {};
  for (const [key, child] of Object.entries(node.children)) {
    const kept = filterPrefSubtree(child, q, path === '' ? key : `${path}.${key}`, within);
    if (kept) setOwnPrefValue(children, key, kept);
  }
  if (Object.keys(children).length === 0) return null;
  return { ...node, children };
}
