// Which leaf describes the value at a path, looking inside the leaves whose
// values are made of fields. What reads a condition's paths against a schema
// asks here.

import type { PrefGroup, PrefSection } from './groups';
import { isPrefLeaf, isPrefSection, prefHoldsValue, prefSectionLeaves } from './helpers';
import { isBuiltinPref, type PrefLeaf, type PrefObject } from './schema';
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
  if (leaf.kind === 'object') return amongFields(prefSectionLeaves((leaf as PrefObject).children), rest, at);
  if (leaf.kind === 'union') {
    const { tag, variants } = leaf as PrefUnion;
    if (rest === tag) return [{ leaf: prefTagLeafOf(leaf as PrefUnion), within: at }];
    // Variants may each describe the same field differently, so each one's is kept.
    const out: PrefHeld[] = [];
    for (const [key, variant] of Object.entries(variants)) {
      const found = amongFields(prefSectionLeaves(variant.children), rest, at);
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
    const [step, inner] = prefEntrySplit(leaf, rest);
    if (leaf.kind === 'map' || /^\d+$/.test(step)) {
      const found: PrefLeavesFound = inner === undefined ? [{ leaf: item }] : insideLeaf(item, inner, under(at, step));
      if (found === UNSEEN) return found;
      if (found !== undefined) return found.map((each) => ({ ...each, entries: [{ at, key: step }, ...(each.entries ?? [])] }));
    }
    return UNSEEN;
  }
  return !isBuiltinPref(leaf) || leaf.kind === 'paint' ? UNSEEN : undefined;
}

/**
 * `rest`, a path inside the list or the map `leaf`, as the key of the entry it is in and the path inside that entry,
 * `undefined` for the entry itself. A key is the first step, but for a map whose item has fields: its keys may hold
 * dots, so the key is the longest one whose remainder names a field of the item, else the whole of `rest`.
 */
export function prefEntrySplit(leaf: PrefLeaf, rest: string): [key: string, inner: string | undefined] {
  const { item } = leaf as Partial<PrefList | PrefMap>;
  if (leaf.kind !== 'map' || item === undefined || (item.kind !== 'object' && item.kind !== 'union')) {
    const dot = rest.indexOf('.');
    return dot < 0 ? [rest, undefined] : [rest.slice(0, dot), rest.slice(dot + 1)];
  }
  for (let dot = rest.lastIndexOf('.'); dot > 0; dot = rest.lastIndexOf('.', dot - 1)) {
    const found = insideLeaf(item, rest.slice(dot + 1), '');
    if (found !== undefined && found !== UNSEEN) return [rest.slice(0, dot), rest.slice(dot + 1)];
  }
  return [rest, undefined];
}

/**
 * Every leaf describing the value at `path`, looking inside `object` and
 * `union` leaves: one, or one per variant holding the field where it sits in
 * a union.
 */
export function prefLeavesHolding(schema: PrefGroup | PrefSection, path: string): PrefLeavesFound {
  if (isPrefSection(schema)) return amongFields(prefSectionLeaves(schema.members), path, undefined);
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
