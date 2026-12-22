import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { isPrefLeaf, prefObjectField, prefTaggedAs, type PrefUnion } from '../index';
import { aliasesOf, moveProblem, orderProblem } from './moveRules';
import { checkKey, checkMemberKeys, claimLeafKeys, claimTopSectionKey, holdsValue, keyFor, keysTakenAt, panelScopeAt, takesDottedKey, uniqueLeafKey } from './schemaKeys';
import {
  checkFits, childrenOf, editChildren, insertAt, isUnder, joinPath, keyOf, nodeAt, outermost, parentPath,
  type ChildMap, type SchemaNode, type SchemaRoot, type SchemaTarget,
} from './schemaTree';
import { rebaseValuePaths, valueMoves, valueRootsAt } from './valuePaths';

export {
  branchUnder, childrenOf, entryHolderAt, fitsUnder, isUnder, joinPath, keyOf, keysOf, levelsOf, nodeAt, outermost, ownChildrenOf,
  ownSlotOf, parentPath, pathOf, slotOf, withinDepth, type ChildMap, type SchemaNode, type SchemaRoot, type SchemaTarget,
} from './schemaTree';
export { isValidKey, keyClashes, keyFromName, keyProblem, keysTakenAt, takesDottedKey, undigit, uniqueKey } from './schemaKeys';
export { heldValuePaths, rebaseValuePaths, valueMoves, valuePathOf, valuePathsAt, type ValueMove } from './valuePaths';
export { aliasNodes, aliasOf, canAlias, copyNodes, VALUE_LINKS, type LinkRule } from './schemaCopy';
export { moveProblem } from './moveRules';

function withoutTag(fields: Record<string, unknown>, [step, ...rest]: string[]): Record<string, unknown> {
  if (step === undefined) return fields;
  const { [step]: held, ...others } = fields;
  if (rest.length === 0) return others;
  if (!isPlainObject(held)) return fields;
  const child = withoutTag(held, rest);
  return Object.keys(child).length === 0 ? others : { ...fields, [step]: child };
}

/** `root` with `node` under `parent` (`null` is the root) at `key`, at `index` or last. Throws where `node` cannot nest,
 *  or it or a member of it would take a key the scope it joins holds. */
export function addNode<R extends SchemaRoot>(root: R, parent: string | null, key: string, node: SchemaNode, index?: number): R {
  const host = nodeAt(root, parent);
  checkFits(host, node);
  return editChildren(root, parent, (kids) => {
    checkKey(keysTakenAt(root, parent, isPrefLeaf(node)), key, !!host && takesDottedKey(host, node), undefined, holdsValue(node));
    checkMemberKeys(node, key, keysTakenAt(root, parent, true), panelScopeAt(root, parent));
    return insertAt(kids, [[key, node]], index ?? Object.keys(kids).length);
  });
}

/** `root` without the node at `path`. */
export function removeNode<R extends SchemaRoot>(root: R, path: string): R {
  const key = keyOf(path);
  return editChildren(root, parentPath(path), (kids) => {
    const { [key]: _gone, ...rest } = kids;
    return rest;
  });
}

/**
 * `root` without the nodes at `paths`; one beneath another goes with it. So does every alias of a removed pref,
 * which would be left showing nothing, and any alias of one of those.
 */
export function removeNodes<R extends SchemaRoot>(root: R, paths: readonly string[]): R {
  let next = root;
  for (let gone = outermost(paths); gone.length > 0;) {
    const values = gone.flatMap((p) => {
      const node = nodeAt(next, p);
      return node ? valueRootsAt(next, p, node) : [];
    });
    next = gone.reduce((r, p) => removeNode(r, p), next);
    gone = outermost(aliasesOf(next, values));
  }
  return next;
}

/** `root` with the node at `path` keyed `next`, and every value path that named it rebased. */
export function renameKey<R extends SchemaRoot>(root: R, path: string, next: string): R {
  const renamed = rekeyed(root, path, next);
  const to = joinPath(parentPath(path), next);
  return renamed === root ? root : rebaseValuePaths(renamed, valueMoves(root, path, renamed, to), root, [[path, to]]);
}

/** `root` with the node at `path` under the key `next`, where it sat; no value path held anywhere follows it. */
export function rekeyed<R extends SchemaRoot>(root: R, path: string, next: string): R {
  const key = keyOf(path);
  if (next === key) return root;
  const host = nodeAt(root, parentPath(path));
  const node = nodeAt(root, path);
  return editChildren(root, parentPath(path), (kids) => {
    checkKey(keysTakenAt(root, parentPath(path), !!node && isPrefLeaf(node)), next, !!host && !!node && takesDottedKey(host, node), key, !node || holdsValue(node));
    return Object.fromEntries(Object.entries(kids).map(([k, v]) => [k === key ? next : k, v]));
  });
}

/** `root` with the node at `path` (`null` is the root) replaced by what `fn` makes of it. */
export function replaceNode<R extends SchemaRoot>(root: R, path: string | null, fn: (n: SchemaNode) => SchemaNode): R {
  if (path === null) return fn(root) as R;
  const key = keyOf(path);
  return editChildren(root, parentPath(path), (kids) => {
    const node = getOwn(kids, key);
    if (!node) throw new Error(`schemaEdit: no node at ${path}`);
    return { ...kids, [key]: fn(node) };
  });
}

/**
 * Set one attribute; `undefined` removes it. Every other field keeps its value, functions included, but for one:
 * an enum made clearable gives up its default, which a clearable enum cannot have.
 */
export function setAttribute<R extends SchemaRoot>(root: R, path: string | null, key: string, value: unknown): R {
  return replaceNode(root, path, (node) => {
    const next: Record<string, unknown> = { ...node };
    if (value === undefined) delete next[key];
    else setOwn(next, key, value);
    if (next.kind === 'enum' && next.clearable === true) next.default = undefined;
    if (key === 'item' && value && typeof value === 'object' && isPrefLeaf(value as SchemaNode)) {
      const item = value as { kind?: string; clearable?: boolean };
      if (item.kind === 'enum' && item.clearable === true) next.item = { ...item, default: undefined };
    }
    if (next.kind === 'union' && key === 'tag' && typeof value === 'string' && value !== '') {
      const prior = (node as { tag?: unknown }).tag;
      const currentDefault = next.default;
      if (typeof prior === 'string' && prior !== value && isPlainObject(currentDefault)) {
        const variant = prefObjectField(currentDefault, prior);
        if (typeof variant === 'string') {
          next.default = prefTaggedAs(next as unknown as PrefUnion, withoutTag(currentDefault, prior.split('.')), variant);
        }
      }
    }
    return next as unknown as SchemaNode;
  });
}

/**
 * Move the nodes at `paths` to `target`, in the order given, a path named twice moved once. A path beneath another
 * moved path travels with it. A moved key that collides with one {@link keysTakenAt} gives for the target parent is
 * renamed with {@link uniqueKey}. Returns the
 * tree, `root` itself when nothing ends up anywhere new, and each moved node's old path in `from` beside its new
 * one in `paths`. Throws where {@link moveProblem} refuses the move: it would leave an alias showing nothing, or put
 * keys in an order no object keeps.
 */
export function moveNodes<R extends SchemaRoot>(
  root: R, paths: readonly string[], target: SchemaTarget,
): { root: R; from: string[]; paths: string[] } {
  const problem = moveProblem(root, paths, target);
  if (problem !== null) throw new Error(`schemaEdit: ${problem}`);
  const moved = shiftNodes(root, paths, target);
  if (moved.root === root) return moved;
  const rows = moved.from.map((f, i) => [f, moved.paths[i]!] as const);
  return { ...moved, root: rebaseValuePaths(moved.root, rows.flatMap(([f, t]) => valueMoves(root, f, moved.root, t)), root, rows) };
}

/** {@link moveNodes} as far as the tree goes: no value path held anywhere follows a moved node. Throws where the moved
 *  keys would sit in an order no object keeps (see {@link orderProblem}). */
export function shiftNodes<R extends SchemaRoot>(
  root: R, paths: readonly string[], target: SchemaTarget,
): { root: R; from: string[]; paths: string[] } {
  const tops = outermost(paths);
  const dest = target.parentPath;
  if (dest !== null && tops.some((p) => dest === p || isUnder(dest, p))) {
    throw new Error('schemaEdit: cannot move a node into itself');
  }
  const moving = tops.map((p) => {
    const node = nodeAt(root, p);
    if (!node) throw new Error(`schemaEdit: no node at ${p}`);
    return { path: p, key: keyOf(p), node };
  });
  const destNode = nodeAt(root, dest) ?? root;
  const destKids = childrenOf(destNode);
  if (!destKids) throw new Error(`schemaEdit: ${dest} cannot hold children`);
  for (const m of moving) checkFits(destNode, m.node);
  const destKeys = Object.keys(destKids);
  const shift = moving.filter((m) => parentPath(m.path) === dest && destKeys.indexOf(m.key) < target.index).length;

  let next = root;
  for (const m of moving) next = removeNode(next, m.path);
  const out: string[] = [];
  const lifted = next;
  next = editChildren(next, dest, (kids) => {
    const taken: ChildMap = { ...keysTakenAt(lifted, dest, false) };
    const leafKeys: ChildMap = { ...keysTakenAt(lifted, dest, true) };
    const panel = panelScopeAt(lifted, dest);
    const entries: Array<[string, SchemaNode]> = moving.map((m) => {
      const key = isPrefLeaf(m.node) ? uniqueLeafKey(leafKeys, keyFor(destNode, m.node, m.key), holdsValue(m.node)) : claimTopSectionKey(taken, leafKeys, m.key, m.node, panel);
      const node = claimLeafKeys(m.node, leafKeys, panel);
      setOwn(taken, key, node);
      if (isPrefLeaf(node)) setOwn(leafKeys, key, node);
      out.push(joinPath(dest, key));
      return [key, node];
    });
    const wanted = Object.keys(kids);
    wanted.splice(Math.max(0, Math.min(target.index - shift, wanted.length)), 0, ...entries.map(([key]) => key));
    const disorder = orderProblem(wanted);
    if (disorder !== null) throw new Error(`schemaEdit: ${disorder}`);
    return insertAt(kids, entries, target.index - shift);
  });
  const from = moving.map((m) => m.path);
  const settled = Object.keys(childrenOf(nodeAt(next, dest) ?? next) ?? {});
  if (out.every((p, i) => p === from[i]) && settled.every((k, i) => k === destKeys[i])) return { root, from, paths: from };
  return { root: next, from, paths: out };
}

/** The outermost of `paths`, in the order the schema holds them. */
export function outermostInOrder(root: SchemaRoot, paths: readonly string[]): string[] {
  const tops = new Set(outermost(paths));
  const out: string[] = [];
  const walk = (node: SchemaNode, path: string | null) => {
    for (const [key, child] of Object.entries(childrenOf(node) ?? {})) {
      const p = joinPath(path, key);
      if (tops.has(p)) out.push(p);
      else walk(child, p);
    }
  };
  walk(root, null);
  return out;
}

/** `paths` with each one at or beneath a `from` re-rooted at its `to`; the moves apply all at once. */
export function rebasePaths(paths: Iterable<string>, moves: ReadonlyArray<readonly [from: string, to: string]>): Set<string> {
  const out = new Set<string>();
  for (const p of paths) {
    const hit = moves.find(([from]) => p === from || isUnder(p, from));
    out.add(hit ? hit[1] + p.slice(hit[0].length) : p);
  }
  return out;
}
