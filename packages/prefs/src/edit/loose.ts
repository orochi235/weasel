import { isPrefLeaf, isPrefSection, prefGroupIsPage, type PrefGroup } from '../index';
import { fitsUnder, nodeAt, type SchemaNode, type SchemaRoot, type SchemaTarget } from './schemaEdit';

/**
 * Whether a root files what it holds onto pages, so that anything under it that is not a page is on none. A
 * section root does not, and neither does a group drawn as a bar, which holds its prefs on its own line, or as a
 * menu, which holds its rows.
 * `pageless` says the root is neither and still files nothing: a layout's, whose rows sit directly under it.
 */
export function holdsPages(root: SchemaRoot, pageless = false): root is PrefGroup {
  return !pageless && !isPrefSection(root) && root.as !== 'bar' && root.as !== 'menu';
}

/** Whether a node sitting under a root that holds pages would be on no page: a leaf, or a group that is not a page. */
export function isLoose(node: SchemaNode): boolean {
  return !isPrefSection(node) && (isPrefLeaf(node) || !prefGroupIsPage(node));
}

/** Whether `node` may sit among the pages of a root that holds them: it nests there, and would not be loose. */
export function fitsAmongPages(root: PrefGroup, node: SchemaNode): boolean {
  return fitsUnder(root, node) && !isLoose(node);
}

/**
 * The keys a group root holds outside any page, which the editor lists as unplaced and leaves out of the tree and
 * the preview. None for a section root, whose leaves a properties panel draws bare, or for a bar or a menu, which hold no pages.
 */
export function looseKeys(root: SchemaRoot, pageless = false): string[] {
  return holdsPages(root, pageless) ? Object.keys(root.children).filter((k) => isLoose(root.children[k]!)) : [];
}

/** A group root less what it holds outside any page; the root itself with nothing loose. */
export function placedOnly(root: PrefGroup): PrefGroup {
  const loose = new Set(looseKeys(root));
  if (loose.size === 0) return root;
  return { ...root, children: Object.fromEntries(Object.entries(root.children).filter(([k]) => !loose.has(k))) };
}

/**
 * Whether the nodes at `paths` may be dropped at the tree's top level, which under a group root holds pages only.
 * Undefined where the top level does not decide it: under a row, or under a root that holds no pages.
 */
export function topLevelAllows(root: SchemaRoot, paths: readonly string[], parentId: string | null, pageless = false): boolean | undefined {
  if (!holdsPages(root, pageless) || parentId !== null) return undefined;
  return paths.every((p) => {
    const node = nodeAt(root, p);
    return node !== undefined && fitsAmongPages(root, node);
  });
}

/** Where a drop on the tree lands in the schema: under a group root the tree's top level lists the pages alone. */
export function schemaTarget(root: SchemaRoot, parentId: string | null, index: number, pageless = false): SchemaTarget {
  if (!holdsPages(root, pageless) || parentId !== null) return { parentPath: parentId, index };
  const keys = Object.keys(root.children);
  const loose = new Set(looseKeys(root));
  const at = keys.filter((k) => !loose.has(k))[index];
  return { parentPath: null, index: at === undefined ? keys.length : keys.indexOf(at) };
}

/** Whether the nodes at `paths` may be taken off their pages: under a root that holds pages, each one that would be loose there. */
export function mayUnplace(root: SchemaRoot, paths: readonly string[], pageless = false): boolean {
  return holdsPages(root, pageless) && paths.every((p) => {
    const node = nodeAt(root, p);
    return node !== undefined && isLoose(node);
  });
}

/** Where a node taken off its page lands: the end of the root, where it is loose. */
export function looseTarget(root: PrefGroup): SchemaTarget {
  return { parentPath: null, index: Object.keys(root.children).length };
}
