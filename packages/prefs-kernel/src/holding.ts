// Which leaf describes the value at a path, looking inside the leaves whose
// values are made of fields. What reads a condition's paths against a schema
// asks here.

import type { PrefGroup, PrefSection } from './groups';
import { isPrefLeaf, isPrefSection, prefHoldsValue, sectionLeavesUnchecked } from './helpers';
import { prefChildrenOf, prefLeafLacks } from './lacks';
import { isPrefKindKnown, prefKindOf } from './kinds';
import type { PrefLeaf, PrefObject } from './schema';
import type { PrefList } from './list';
import type { PrefMap } from './map';
import { prefTagLeafOf, type PrefUnion } from './union';

/** A value the schema says nothing about: an entry of a list, a field of an app-defined kind. */
export const UNSEEN = Symbol('unseen');

/** What describes a union's field under a variant that reaches it only through a value the schema says nothing about. */
export const UNSEEN_LEAF: PrefLeaf = { kind: 'unseen', name: '', description: '', default: undefined };

/** A union on the way to a value, and the variant the value is read under. */
export interface PrefHeldVariant {
  /** The union leaf's path. */
  at: string;
  tag: string;
  key: string;
}

/** The leaf describing a value, and the path of the `object` or `union` leaf it is a field of, when it is one. */
export interface PrefHeld {
  leaf: PrefLeaf;
  within?: string;
  /** The variants the value is a field of, outermost first: it is described by `leaf` only while each union holds its variant. */
  variants?: readonly PrefHeldVariant[];
  /** The entries of lists and maps the value is in, outermost first: it exists only while each collection holds its key. */
  entries?: readonly PrefHeldEntry[];
}

/** A list or a map on the way to a value, and the key of the entry the value is in. */
export interface PrefHeldEntry {
  /** The collection leaf's path. */
  at: string;
  key: string;
}

/** What a path resolves to among a schema's leaves: the leaves holding it, `UNSEEN` when no leaf's key reaches it, or undefined. */
export type PrefLeavesFound = PrefHeld[] | typeof UNSEEN | undefined;

const under = (at: string, key: string): string => (at === '' ? key : `${at}.${key}`);

/** `at` is the path of the leaf the fields belong to, `undefined` for a section schema's own leaves. */
/**
 * The field whose key is `path`, else the one with the longest key `path` lies under: of a section's `style` and
 * `style.border`, `style.border.width` is the latter's.
 */
export function fieldHolding(fields: [key: string, leaf: PrefLeaf][], path: string): [key: string, leaf: PrefLeaf] | undefined {
  let found: [key: string, leaf: PrefLeaf] | undefined;
  for (const field of fields) {
    if (field[0] === path) return field;
    if (path.startsWith(`${field[0]}.`) && (found === undefined || field[0].length > found[0].length)) found = field;
  }
  return found;
}

function amongFields(fields: [key: string, leaf: PrefLeaf][], path: string, at: string | undefined): PrefLeavesFound {
  const found = fieldHolding(fields, path);
  if (found === undefined) return undefined;
  const [key, leaf] = found;
  if (key === path) return [{ leaf, ...(at === undefined ? {} : { within: at }) }];
  return insideLeaf(leaf, path.slice(key.length + 1), under(at ?? '', key));
}

function insideLeaf(leaf: PrefLeaf, rest: string, at: string): PrefLeavesFound {
  if (prefLeafLacks(leaf) !== undefined) return undefined;
  if (leaf.kind === 'object') return amongFields(sectionLeavesUnchecked(prefChildrenOf(leaf as PrefObject)), rest, at);
  if (leaf.kind === 'union') {
    const { tag, variants } = leaf as PrefUnion;
    if (rest === tag) return [{ leaf: prefTagLeafOf(leaf as PrefUnion), within: at }];
    // Variants may each describe the same field differently, so each one's is kept.
    const out: PrefHeld[] = [];
    for (const [key, variant] of Object.entries(variants)) {
      const found = amongFields(sectionLeavesUnchecked(prefChildrenOf(variant)), rest, at);
      const held = found === UNSEEN ? [{ leaf: UNSEEN_LEAF }] : (found ?? []);
      for (const each of held) out.push({ ...each, variants: [{ at, tag, key }, ...(each.variants ?? [])] });
    }
    if (out.length && out.every((each) => each.leaf === UNSEEN_LEAF)) return UNSEEN;
    return out.length ? out : undefined;
  }
  if (leaf.kind === 'list' || leaf.kind === 'map') {
    // An entry is described by the item, as the reader reads through it; a path the item does not describe stays unseen.
    // An app-defined renderer's list or map may declare no item; then nothing describes its entries.
    const { item } = leaf as Partial<PrefList | PrefMap>;
    if (item === undefined) return UNSEEN;
    const out: PrefHeld[] = [];
    for (const [key, inner] of prefEntrySplits(leaf, rest)) {
      if (leaf.kind === 'list' && !isPrefListIndex(key)) continue;
      // The key is escaped in the entry's path, so a read of what the field sits in finds this entry and no other.
      const found = inner === undefined ? [{ leaf: item }] : insideLeaf(item, inner, under(at, prefEntryStep(key)));
      const held = found === UNSEEN ? [{ leaf: UNSEEN_LEAF }] : (found ?? []);
      for (const each of held) out.push({ ...each, entries: [{ at, key }, ...(each.entries ?? [])] });
    }
    return out.every((each) => each.leaf === UNSEEN_LEAF) ? UNSEEN : out;
  }
  return !isPrefKindKnown(leaf) || prefKindOf(leaf.kind)?.opaque ? UNSEEN : undefined;
}

/**
 * Each way `rest` splits into an entry's key and the path inside it, in the order a read tries them: the entry is the
 * first whose key the collection holds.
 */
export function prefEntrySplits(leaf: PrefLeaf, rest: string): [key: string, inner: string | undefined][] {
  const longest = prefEntrySplit(leaf, rest);
  const first = prefFirstEntrySplit(leaf, rest);
  return longest[1] === first[1] ? [longest] : [longest, first];
}

/** Whether `step` names an entry of a list: an index. */
export const isPrefListIndex = (step: string): boolean => /^\d+$/.test(step);

const escapePair = (path: string, i: number): boolean =>
  path.charAt(i) === '\\' && (path.charAt(i + 1) === '\\' || path.charAt(i + 1) === '.');

/** The steps of a dotted path, with escaped dots and backslashes preserved. */
export function prefPathSteps(path: string): string[] {
  const steps: string[] = [];
  let start = 0;
  for (let i = 0; i < path.length; i++) {
    if (escapePair(path, i)) i++;
    else if (path.charAt(i) === '.') {
      steps.push(path.slice(start, i));
      start = i + 1;
    }
  }
  steps.push(path.slice(start));
  return steps;
}

/** A map's key as one path step, with its dots and backslashes escaped. */
export const prefEntryStep = (key: string): string => key.replace(/[.\\]/g, '\\$&');

/** A map key as written in a dotted path, decoded into the key it names. */
const unescapeEntry = (key: string): string => key.replace(/\\([\\.])/g, '$1');

/** Split at the first path separator, allowing escaped dots in map keys. */
function prefFirstEntrySplit(leaf: PrefLeaf, rest: string): [key: string, inner: string | undefined] {
  const key = leaf.kind === 'map' ? prefPathSteps(rest)[0]! : rest.split('.', 1)[0]!;
  const inner = key.length === rest.length ? undefined : rest.slice(key.length + 1);
  return [leaf.kind === 'map' ? unescapeEntry(key) : key, inner];
}

/**
 * A map key may escape dots as `\.`. Without an escape, scalar items take the whole path as their key,
 * and object and union items take the longest key whose remainder names a field.
 */
export function prefEntrySplit(leaf: PrefLeaf, rest: string): [key: string, inner: string | undefined] {
  const first = prefFirstEntrySplit(leaf, rest);
  const { item } = leaf as Partial<PrefList | PrefMap>;
  if (leaf.kind !== 'map' || item === undefined || !isPrefKindKnown(item)) return first;
  const [key, inner] = first;
  if (inner === undefined || rest.slice(0, rest.length - inner.length - 1) !== key) return first;
  if (item.kind === 'list' || item.kind === 'map' || prefKindOf(item.kind)?.opaque) return first;
  if (item.kind === 'object' || item.kind === 'union') {
    const steps = prefPathSteps(rest);
    for (let i = steps.length - 1; i > 0; i--) {
      const dot = steps.slice(0, i).join('.').length;
      const found = insideLeaf(item, rest.slice(dot + 1), '');
      if (found !== undefined && found !== UNSEEN) return [unescapeEntry(rest.slice(0, dot)), rest.slice(dot + 1)];
    }
  }
  return [unescapeEntry(rest), undefined];
}

/**
 * Every leaf describing the value at `path`, looking inside `object` and
 * `union` leaves: one, or one per variant holding the field where it sits in
 * a union, and one per key the path may name an entry of a map by, in the
 * order a read tries them. The first whose variants and entries are held
 * describes the value.
 */
export function prefLeavesHolding(schema: PrefGroup | PrefSection, path: string): PrefLeavesFound {
  if (isPrefSection(schema)) return amongFields(sectionLeavesUnchecked(schema.members), path, undefined);
  const steps = path.split('.');
  let node: PrefLeaf | PrefGroup = schema;
  for (let i = 0; i < steps.length; i++) {
    if (isPrefLeaf(node)) return insideLeaf(node, steps.slice(i).join('.'), steps.slice(0, i).join('.'));
    if (!Object.hasOwn(node.children, steps[i]!)) return undefined;
    node = node.children[steps[i]!]!;
  }
  return isPrefLeaf(node) ? [{ leaf: node }] : undefined;
}

/** {@link prefLeavesHolding} inside one entry of a list or a map whose `item` this is; the empty path is the entry itself. */
export function prefLeavesHoldingIn(item: PrefLeaf, path: string): PrefLeavesFound {
  return path === '' ? [{ leaf: item }] : insideLeaf(item, path, '');
}

/**
 * The schema that answers for the value at `path`: `schema` where a leaf of
 * it describes that value, else `over`, the schema `schema` is drawn over. A
 * leaf holding no value, a label's text, describes none.
 * So a path both hold is `schema`'s. One `schema` reaches only as
 * {@link UNSEEN}, inside an entry or an app-defined kind it says nothing more
 * about, is `over`'s where a leaf of `over` describes it, and else `schema`'s.
 * Every reader of a condition's paths that takes a second schema asks here
 * which one to read.
 */
export function prefSchemaHolding(
  schema: PrefGroup | PrefSection, path: string, over?: PrefGroup | PrefSection,
): PrefGroup | PrefSection {
  if (over === undefined) return schema;
  const found = prefLeavesHolding(schema, path);
  if (found === UNSEEN) return describes(prefLeavesHolding(over, path)) ? over : schema;
  return describes(found) ? schema : over;
}

const describes = (found: PrefLeavesFound): boolean =>
  Array.isArray(found) && found.some(({ leaf }) => prefHoldsValue(leaf));
