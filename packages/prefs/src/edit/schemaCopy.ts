import { setOwn } from '@weasel-js/registry';
import { isPrefLeaf, isPrefSection, prefHoldsValue, type PrefAlias } from '../index';
import { claimLeafKeys, claimSectionKey, claimTopSectionKey, holdsValue, keyFor, keysTakenAt, leafClaims, panelScopeAt, rekeyMembers, uniqueKey, uniqueLeafKey, validKey } from './schemaKeys';
import {
  checkFits, childrenOf, editChildren, insertAt, joinPath, keyOf, keysOf, nodeAt, outermost, parentPath, pathOf,
  type ChildMap, type SchemaNode, type SchemaRoot, type SchemaTarget,
} from './schemaTree';
import { rebaseValuePaths, valueMoves, valuePathOf } from './valuePaths';

/** Whether the node at `path` can be shown a second time: a leaf that holds a value, or an alias of one, and no field of an `object` leaf. */
export function canAlias(root: SchemaRoot, path: string): boolean {
  const node = nodeAt(root, path);
  if (!node || !isPrefLeaf(node) || !(prefHoldsValue(node) || node.kind === 'alias')) return false;
  const keys = keysOf(path);
  return !keys.slice(0, -1).some((_, i) => isPrefLeaf(nodeAt(root, pathOf(keys.slice(0, i + 1)))!));
}

/** An alias of the leaf at `path`: unnamed, so it reads as the leaf it shows. */
export function aliasOf(root: SchemaRoot, path: string): PrefAlias {
  return { kind: 'alias', name: '', description: '', default: undefined, of: valuePathOf(root, path) };
}

/** What a link drag sets down: whether the node at a path can be shown a second time, and the node that shows it. */
export interface LinkRule {
  can(root: SchemaRoot, path: string): boolean;
  of(root: SchemaRoot, path: string): SchemaNode;
  /** The bar's tool that makes one: its label, and what its tooltip says it does. */
  label: string;
  title: string;
}

/** A pref's links: an alias of a leaf that holds a value. */
export const VALUE_LINKS: LinkRule = { can: canAlias, of: aliasOf, label: 'Add alias', title: 'Show each selected pref in a second place' };

/** A layout's links: a second pointer to what a pointer shows. Its paths are none of the dialog's, so an alias of one by its own path names nothing. */
export const LAYOUT_LINKS: LinkRule = {
  can: (root, path) => {
    const node = nodeAt(root, path);
    return node !== undefined && isPrefLeaf(node) && node.kind === 'alias';
  },
  of: (root, path) => nodeAt(root, path)!,
  label: VALUE_LINKS.label,
  title: VALUE_LINKS.title,
};

/** The key an alias of the leaf keyed `key` starts from. Under a section root a key is a value's path, and an alias holds no value to put at its leaf's. */
function aliasKey(root: SchemaRoot, key: string): string {
  return isPrefSection(root) ? `${key.replaceAll('.', '_')}Alias` : key;
}

/**
 * `root` with a link of each node at `paths` set at `target`, as `links` makes them, the nodes left where they are.
 * A link takes its node's key where {@link keysTakenAt} has none like it for the target, and a numbered one where it does.
 */
export function aliasNodes<R extends SchemaRoot>(root: R, paths: readonly string[], target: SchemaTarget, links: LinkRule = VALUE_LINKS): { root: R; paths: string[] } {
  const dest = target.parentPath;
  const destNode = nodeAt(root, dest) ?? root;
  if (!childrenOf(destNode)) throw new Error(`schemaEdit: ${dest} cannot hold children`);
  const made = paths.map((p) => {
    const node = nodeAt(root, p);
    if (!node) throw new Error(`schemaEdit: no node at ${p} to alias`);
    if (!links.can(root, p)) throw new Error(`schemaEdit: ${p} cannot be aliased`);
    const alias = links.of(root, p);
    checkFits(destNode, alias);
    // A second of the same alias holds no value either, so it starts from the first one's key.
    return { base: alias === node ? keyOf(p) : aliasKey(root, keyOf(p)), alias };
  });
  const out: string[] = [];
  const next = editChildren(root, dest, (kids) => {
    const taken: ChildMap = { ...keysTakenAt(root, dest, false) };
    const leafKeys: ChildMap = { ...keysTakenAt(root, dest, true) };
    const panel = panelScopeAt(root, dest);
    const entries: Array<[string, SchemaNode]> = made.map((m) => {
      const base = validKey(keyFor(destNode, m.alias, m.base));
      const key = isPrefLeaf(m.alias)
        ? uniqueLeafKey(leafClaims(leafKeys, taken), base, holdsValue(m.alias))
        : claimTopSectionKey(taken, leafKeys, base, m.alias, panel);
      const node = claimLeafKeys(m.alias, leafKeys, panel);
      setOwn(taken, key, node);
      if (isPrefLeaf(node)) setOwn(leafKeys, key, node);
      out.push(joinPath(dest, key));
      return [key, node];
    });
    return insertAt(kids, entries, target.index);
  });
  return { root: next, paths: out };
}


/**
 * `root` with a copy of each node at `paths` set at `target`, the originals left where they are. A copy keeps its
 * key where {@link keysTakenAt} has none like it for the target, and takes a numbered one where it does. `paths`
 * are the copies' paths, in the order given, less any node already under another one copied.
 *
 * Under a section root a leaf's key is the path its value lives at, which no second leaf can have, so the copy of
 * a leaf that holds a value is an alias of it, and a copied section holds an alias of each such leaf inside it.
 */
export function copyNodes<R extends SchemaRoot>(root: R, paths: readonly string[], target: SchemaTarget): { root: R; paths: string[] } {
  const tops = outermost(paths);
  const dest = target.parentPath;
  const destNode = nodeAt(root, dest) ?? root;
  if (!childrenOf(destNode)) throw new Error(`schemaEdit: ${dest} cannot hold children`);
  const copying = tops.map((p) => {
    const node = nodeAt(root, p);
    if (!node) throw new Error(`schemaEdit: no node at ${p}`);
    checkFits(destNode, node);
    return { path: p, node };
  });
  const aliasing = isPrefSection(root);
  const out: string[] = [];
  const next = editChildren(root, dest, (kids) => {
    const taken: ChildMap = { ...keysTakenAt(root, dest, false) };
    const leafKeys: ChildMap = { ...keysTakenAt(root, dest, true) };
    const panel = panelScopeAt(root, dest);
    const leafKey = (key: string, node: SchemaNode, siblings: ChildMap): string => {
      const free = uniqueLeafKey(leafClaims(leafKeys, siblings), key, holdsValue(node));
      setOwn(leafKeys, free, node);
      return free;
    };
    /** The copy of the node at `path`, and the key it takes, never one of `siblings`; a section inside a copied one
     *  keeps its own but where a panel lists it beside a leaf of that key. */
    const copyOf = (path: string, node: SchemaNode, top: boolean, siblings: ChildMap = {}): [string, SchemaNode] => {
      if (isPrefLeaf(node)) {
        const shown = aliasing && prefHoldsValue(node) && canAlias(root, path) ? aliasOf(root, path) : node;
        const key = shown === node ? keyOf(path) : aliasKey(root, keyOf(path));
        return [leafKey(top ? validKey(keyFor(destNode, shown, key)) : key, shown, top ? taken : siblings), shown];
      }
      if (!isPrefSection(node)) return [top ? uniqueKey(taken, validKey(keyOf(path))) : keyOf(path), node];
      const key = top ? claimTopSectionKey(taken, leafKeys, validKey(keyOf(path)), node, panel) : claimSectionKey(leafKeys, keyOf(path), node, panel, siblings);
      const members = rekeyMembers(node.members, (k, kid, others) => copyOf(joinPath(path, k), kid, false, others));
      return [key, { ...node, members } as SchemaNode];
    };
    const entries: Array<[string, SchemaNode]> = copying.map((c) => {
      const entry = copyOf(c.path, c.node, true);
      setOwn(taken, entry[0], entry[1]);
      if (isPrefLeaf(entry[1])) setOwn(leafKeys, entry[0], entry[1]);
      out.push(joinPath(dest, entry[0]));
      return entry;
    });
    return insertAt(kids, entries, target.index);
  });
  return { root: followedInCopies(root, next, copying.map((c) => c.path), out), paths: out };
}

/**
 * `next` with every value path a copy holds to a value inside the node it copies followed to the copy's own, as a move
 * would: a copied group's condition that reads a setting of the group reads the copy's. An alias a copy is made as
 * holds no value of its own, so nothing follows to one.
 */
function followedInCopies<R extends SchemaRoot>(root: R, next: R, from: readonly string[], to: readonly string[]): R {
  const aliased = new Set<string>();
  const walk = (node: SchemaNode, path: string): void => {
    if (isPrefLeaf(node) && node.kind === 'alias') aliased.add(valuePathOf(next, path));
    for (const [key, kid] of Object.entries(childrenOf(node) ?? {})) walk(kid, joinPath(path, key));
  };
  for (const p of to) walk(nodeAt(next, p)!, p);
  const moves = from.flatMap((f, i) => valueMoves(root, f, next, to[i]!)).filter(([, at]) => !aliased.has(at));
  const followed = rebaseValuePaths(next, moves, root, from.map((f, i) => [f, to[i]!] as const));
  if (followed === next) return next;
  return editChildren(next, to.length > 0 ? parentPath(to[0]!) : null, (kids) => {
    const kept: ChildMap = { ...kids };
    for (const p of to) setOwn(kept, keyOf(p), nodeAt(followed, p)!);
    return kept;
  });
}
