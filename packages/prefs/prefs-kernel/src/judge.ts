import { createPart, getOwn } from '@weasel-js/registry';
// Who answers a condition: a judge, made from a way to read values.

import { prefConditionHolds, prefConditionReadsItem, prefRootConditionReader, type PrefCondition, type PrefConditionReader } from './condition';
import type { PrefGroup, PrefSection } from './groups';
import { isPrefLeaf, isPrefSection, prefHoldsValue, sectionLeavesUnchecked, prefValueAt } from './helpers';
import { fieldHolding, isPrefListIndex, prefHeldEntrySplit, prefSchemaHolding } from './holding';
import { prefObjectField, prefObjectOf } from './object';
import { prefIsClearable, prefIsEncoded, prefValueAbsent } from './leafValue';
import { prefChildrenOf, prefLeafLacks } from './lacks';
import { prefChainOf, prefEnumParents, type PrefChainOf } from './lineage';
import { prefListHeld, type PrefList } from './list';
import type { PrefMap } from './map';
import { isPrefKindKnown } from './kinds';
import { prefStringHeld } from './repair';
import type { PrefEnum, PrefLeaf, PrefObject, PrefString } from './schema';
import { isPrefScope, PREF_NO_MEMBER, prefScopeMember } from './scope';
import { prefOverridesLookup, prefScopedDefault, prefScopesOf, prefStoredOverridesLookup } from './scopeSpec';
import { shownReaderOver } from './shown';
import { prefVariantOf, type PrefUnion } from './union';

/** Every field a schema node holds a {@link PrefCondition} in. `activeIf` is an action leaf's alone. */
export const PREF_CONDITION_FIELDS = ['showIf', 'enableIf', 'activeIf'] as const;

/** Which of a node's conditions a {@link PrefConditionJudge} is asked about. */
export type PrefConditionField = (typeof PREF_CONDITION_FIELDS)[number];

const NODE_FIELDS: readonly PrefConditionField[] = PREF_CONDITION_FIELDS.filter((field) => field !== 'activeIf');

/** The {@link PREF_CONDITION_FIELDS} a node may hold a condition in: an `activeIf` on anything but an action leaf is its
 *  renderer's own data. */
export function prefConditionFieldsOf(node: object): readonly PrefConditionField[] {
  return (node as { kind?: unknown }).kind === 'action' ? PREF_CONDITION_FIELDS : NODE_FIELDS;
}

/**
 * Says whether one condition holds. {@link prefJudge} makes one from a value
 * reader; a surface drawing several values at once writes its own, to say
 * what a condition that holds for some and not for others comes to.
 */
export type PrefConditionJudge = (condition: PrefCondition, field: PrefConditionField) => boolean;

/** Reads a value by path, as {@link prefReader} makes one. */
type Read = (path: string) => unknown;

/** One entry of a list or a map: the `item` leaf describing it, and what it holds. */
export interface PrefEntry {
  item: PrefLeaf;
  value: unknown;
}

/** What `entry` holds at `path`, the empty path being the entry itself: what the item shows holding its value
 *  ({@link shownValue}, its selectors read by `read`), a field read as {@link fieldValue} reads it. */
function entryValue({ item, value }: PrefEntry, path: string, read: Read, asStored: boolean, chainsOf: ChainsOf): unknown {
  const held = prefIsClearable(item) && prefValueAbsent(item, value) ? undefined : shownValue(item, value, read, asStored, chainsOf);
  return path === '' ? held : fieldValue(item, held, path, read, asStored, chainsOf);
}

/**
 * A judge over one set of values, read by path. A condition compares each
 * value as the control over its leaf in `schema` shows it
 * ({@link prefShownReader}), so `read` hands back what is stored. A test
 * that reads from the entry (`from: 'item'`) reads `entry`, and finds nothing
 * held where none is given. `over` is the schema `schema` is drawn over: a
 * path no leaf of `schema` holds is compared as the leaf of `over` there
 * shows it. Given a reader {@link prefReader} made, it reads an encoded leaf
 * holding nothing as holding nothing, which the leaf's encoding reads as its
 * default, rather than as that default already decoded.
 */
export function prefJudge(
  schema: PrefGroup | PrefSection, given: (path: string) => unknown, entry?: PrefEntry, over?: PrefGroup | PrefSection,
): PrefConditionJudge {
  const read = AS_STORED.get(given) ?? given;
  const chainsOf = enumChains(schema)(over ?? schema);
  const stored: PrefConditionReader = (path, from) => (from === 'item' ? entry && entryValue(entry, path, read, true, chainsOf) : read(path));
  const shown = prefRootConditionReader(shownReaderOver(schema, stored, entry?.item, over, BENEATH.get(read)));
  return (condition) => prefConditionHolds(condition, shown);
}

/**
 * `holds` for every condition but one that reads the entry, which is left
 * unanswered, which is to say holding: what a walk with no entry in hand
 * asks inside the item of a list or a map.
 */
export function deferEntryConditions(holds: PrefConditionJudge): PrefConditionJudge {
  return (condition, field) => prefConditionReadsItem(condition) || holds(condition, field);
}

/**
 * Reads a value by path the way a form over `schema` shows it: what `values`
 * holds there, else what the leaf at that path holds with nothing stored (its
 * `auto.value` where it starts auto, its `defaultScope` where it has one, else
 * its `default`), or the part of that the rest of the path names, as
 * {@link fieldValue} reads it. A split
 * value reads as the one its selectors' options, read the same way, name.
 * `over` is the schema `schema` is drawn over: a path no leaf of `schema`
 * holds is read as the leaf of `over` there shows it, its selectors read as
 * this reader reads them, so a selector `schema` redeclares picks the option.
 */
export function prefReader(schema: PrefGroup | PrefSection, values: unknown, over?: PrefGroup | PrefSection): (path: string) => unknown {
  const read = readerOf(schema, values, over, false);
  AS_STORED.set(read, readerOf(schema, values, over, true));
  return read;
}

/** {@link prefReader}, where `asStored` reads an encoded leaf holding nothing as nothing held rather than its default. */
function readerOf(
  schema: PrefGroup | PrefSection, values: unknown, over: PrefGroup | PrefSection | undefined, asStored: boolean,
): Read {
  // A selector split by the leaf it selects for reads as nothing held while that leaf is being read.
  const reading = new Set<string>();
  const chainsOf = enumChains(schema)(over ?? schema);
  const read = (path: string): unknown => {
    if (reading.has(path)) return undefined;
    reading.add(path);
    try {
      return readIn(over && prefSchemaHolding(schema, path, over) === over ? over : schema, path);
    } finally {
      reading.delete(path);
    }
  };
  const readIn = (from: PrefGroup | PrefSection, path: string): unknown => {
    const found = leafHolding(from, path);
    if (found === undefined) return prefValueAt(values, path);
    const [key, leaf] = found;
    const value = shownAt(leaf, prefValueAt(values, key), values, key, read, asStored, chainsOf);
    if (key === path) return value;
    return fieldValue(leaf, value, path.slice(key.length + 1), read, asStored, chainsOf);
  };
  if (over) BENEATH.set(read, (path) => readIn(over, path));
  return read;
}

/** For each reader {@link prefReader} made over a second schema, how that schema alone reads a path. */
const BENEATH = new WeakMap<Read, Read>();

/** For each reader {@link prefReader} made, the same reader taking an encoded leaf's values in their stored form. */
const AS_STORED = new WeakMap<Read, Read>();

/** The chains of a selector's options, or `undefined` where none of them has a parent. */
type ChainsOf = (selector: string) => PrefChainOf | undefined;

/**
 * The chains of each `enum` selector of a schema, or of the schema it is drawn over where it declares none. An admitted
 * selector's parents are its store's to know, and the store has folded what is split by one. A surface may make a reader
 * on every render, so each selector is looked up once for the two schemas, not once for each reader.
 */
const enumChains = createPart((schema: PrefGroup | PrefSection) => createPart((over: PrefGroup | PrefSection): ChainsOf => {
  const known = new Map<string, PrefChainOf | undefined>();
  return (selector) => {
    if (!known.has(selector)) known.set(selector, enumChain(prefSchemaHolding(schema, selector, over), selector));
    return known.get(selector);
  };
}));

function enumChain(schema: PrefGroup | PrefSection, selector: string): PrefChainOf | undefined {
  const found = leafHolding(schema, selector);
  const parentOf = found?.[0] === selector && found[1].kind === 'enum' ? prefEnumParents(found[1] as PrefEnum) : undefined;
  return parentOf && prefChainOf(() => parentOf);
}

/** The leaf of `schema` at `path`, or the one whose value `path` names a part of, with that leaf's own path. */
function leafHolding(schema: PrefGroup | PrefSection, path: string): [key: string, leaf: PrefLeaf] | undefined {
  if (isPrefSection(schema)) {
    return fieldHolding(sectionLeavesUnchecked(schema.members), path);
  }
  const steps = path.split('.');
  let node: PrefGroup = schema;
  for (let i = 0; i < steps.length; i++) {
    if (!Object.hasOwn(node.children, steps[i]!)) return undefined;
    const child: PrefLeaf | PrefGroup = node.children[steps[i]!]!;
    if (isPrefLeaf(child)) return [steps.slice(0, i + 1).join('.'), child];
    node = child;
  }
  return undefined;
}

/**
 * The field at `rest` of `value`, which `leaf` shows, as a form draws it: each field on the way read as its own leaf
 * shows it, so where an object omits one, the default of the leaf describing it, and absent where none does. An
 * object leaf's scalar is read as the object it lifts to, and one it cannot lift as holding no fields, as the form
 * draws them blank.
 */
function fieldValue(leaf: PrefLeaf, value: unknown, rest: string, read: Read, asStored: boolean, chainsOf: ChainsOf): unknown {
  if (leaf.kind === 'list' || leaf.kind === 'map') return entryAt(leaf, value, rest, read, asStored, chainsOf);
  if (leaf.kind === 'union') {
    const union = leaf as PrefUnion;
    const variant = prefVariantOf(union, value);
    if (rest === union.tag && variant !== undefined) return variant[0];
    return variant === undefined ? prefValueAt(value, rest) : fieldValue(variant[1], value, rest, read, asStored, chainsOf);
  }
  if (leaf.kind !== 'object') return prefValueAt(value, rest);
  const held = prefObjectOf(leaf as PrefObject, value);
  if (held === undefined && !prefValueAbsent(leaf, value)) return undefined;
  const found = fieldHolding(sectionLeavesUnchecked(prefChildrenOf(leaf as PrefObject)), rest);
  if (found === undefined) return prefValueAt(held, rest);
  const [key, field] = found;
  const own = prefObjectField(held, key);
  const shown = shownAt(field, own, held, key, read, asStored, chainsOf);
  return key === rest ? shown : fieldValue(field, shown, rest.slice(key.length + 1), read, asStored, chainsOf);
}

/** What the entry `rest` begins with holds at the rest of it, as {@link entryValue} reads it; absent where there is no such entry. */
function entryAt(leaf: PrefLeaf, value: unknown, rest: string, read: Read, asStored: boolean, chainsOf: ChainsOf): unknown {
  const { item } = leaf as Partial<PrefList | PrefMap>;
  if (leaf.kind === 'list' && !isPrefListIndex(rest.split('.', 1)[0]!)) return prefValueAt(value, rest);
  if (typeof value !== 'object' || value === null) return undefined;
  const split = prefHeldEntrySplit(leaf, rest, (key) => Object.hasOwn(value, key));
  if (split === undefined) return undefined;
  const [key, inner] = split;
  const held = getOwn(value as Record<string, unknown>, key);
  if (item === undefined || !isPrefKindKnown(item)) return inner === undefined ? held : prefValueAt(held, inner);
  return entryValue({ item, value: held }, inner ?? '', read, asStored, chainsOf);
}

function shownAt(leaf: PrefLeaf, value: unknown, parent: unknown, key: string, read: Read, asStored: boolean, chainsOf: ChainsOf): unknown {
  const cleared = prefIsClearable(leaf) && prefValueAbsent(leaf, value) && holdsPath(parent, key);
  return cleared ? undefined : shownValue(leaf, value, read, asStored, chainsOf);
}

function holdsPath(value: unknown, path: string): boolean {
  const dot = path.lastIndexOf('.');
  const parent = dot < 0 ? value : prefValueAt(value, path.slice(0, dot));
  return typeof parent === 'object' && parent !== null && Object.hasOwn(parent, path.slice(dot + 1));
}

/**
 * What `leaf`, holding `held`, reads as: with nothing held, what it holds unset; a split value, the option `read`
 * selects; a list, held to its length limits; a union's value whose tag names no variant, the union's default.
 */
function shownValue(leaf: PrefLeaf, held: unknown, read: Read, asStored: boolean, chainsOf: ChainsOf): unknown {
  const unset = prefValueAbsent(leaf, held);
  const fallback = (unset && prefIsClearable(leaf)) || (asStored && prefIsEncoded(leaf)) ? undefined : leaf.default;
  const scoped = scopedValue(leaf, unset ? unsetValue(leaf, fallback) : held, read, fallback, asStored, chainsOf);
  const value = leaf.kind === 'list' && Array.isArray(scoped) ? prefListHeld(leaf as PrefList, scoped) : scoped;
  if (leaf.kind === 'string' && typeof value === 'string') return prefStringHeld(leaf as PrefString, value);
  const stale = leaf.kind === 'union' && value !== undefined && prefLeafLacks(leaf) === undefined && prefVariantOf(leaf as PrefUnion, value) === undefined;
  return stale ? leaf.default : value;
}

/** Leaves whose own values are plain objects, which may hold `$by` and `$in` as keys of their own. */
const holdsObjects = (leaf: PrefLeaf): boolean => OBJECT_KINDS.has(leaf.kind) || !isPrefKindKnown(leaf);
const OBJECT_KINDS: ReadonlySet<string> = new Set(['object', 'map', 'union']);

/**
 * What a split value reads as at the option each scope's own selector, read by `read`, names, up the chain `chainsOf`
 * gives that option: as the store reads it, whether or not the leaf still declares that selector. A leaf
 * {@link holdsObjects} reads a scope's shape as split only where it declares `scopes`.
 */
function scopedValue(leaf: PrefLeaf, value: unknown, read: Read, fallback: unknown, asStored: boolean, chainsOf: ChainsOf): unknown {
  if (holdsObjects(leaf) && prefScopesOf(leaf).length === 0) return value;
  const overridesOf = asStored ? prefStoredOverridesLookup(leaf) : prefOverridesLookup(leaf);
  while (isPrefScope(value)) {
    const option = read(value.$by);
    value = prefScopeMember(value, option === undefined || option === null ? undefined : String(option), overridesOf, chainsOf(value.$by));
    if (value === PREF_NO_MEMBER) return fallback;
  }
  return value;
}

function unsetValue(leaf: PrefLeaf, fallback: unknown): unknown {
  if (prefHoldsValue(leaf) && typeof leaf.auto === 'object' && leaf.auto !== null && leaf.auto.on === true) return leaf.auto.value;
  if (prefIsClearable(leaf)) return leaf.defaultScope;
  return prefScopedDefault(leaf) ?? fallback;
}
