import { getOwn, matchQuery, setOwn } from '@weasel-js/registry';
import { prefAliasedLeaf, prefAliasName, prefAliasTarget, type PrefAlias } from './alias';
import type { PrefGroup, PrefSection } from './groups';
import { prefChildrenOf, prefLeafLacks, prefVariantsOf } from './lacks';
import type { PrefList } from './list';
import type { PrefMap } from './map';
import type { PrefLeaf, PrefObject } from './schema';
import type { PrefUnion } from './union';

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
export function refuseSectionMark(key: string): void {
  if (key.startsWith('#')) throw new Error(`[prefs] schema key "${key}" starts with "#", which marks a section's path`);
  const marked = key.split('.').find((segment) => segment.startsWith('#'));
  if (marked !== undefined) throw new Error(`[prefs] schema key "${key}" has segment "${marked}" starting with "#", which marks a section's path`);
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

/** The record holding the paths one of a store's layers locks. Reserved as {@link VERSION_RECORD} is. */
export const LOCKS_RECORD = '$locks';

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
      if (prefix === '' && (key === VERSION_RECORD || key === LOCKS_RECORD)) {
        throw new Error(`[prefs] schema key "${key}" is reserved`);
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
export function assignPrefValueAt(root: Record<string, unknown>, path: string, value: unknown, made?: Set<object>): void {
  writeAt(root, path, value, made);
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
