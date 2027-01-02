import { isPrefLeaf, type PrefGroup } from '../index';
import { childrenOf, joinPath, keysOf, type SchemaNode, type SchemaRoot } from './schemaEdit';
import { isBundleNode, isMemberNode } from './bundleTree';

/**
 * Whether `node` may sit `depth` levels under a Bundles tree's root, 1 being a package's section: where
 * `readBundles` reads it, as a package, a bundle, a standalone atom, or a bundle's member, by the readers' own
 * tests (`isBundleNode`, `isMemberNode`). A link may sit anywhere, waiting to be dragged into the bundle that takes it.
 */
export function bundleFitsAt(node: SchemaNode, depth: number): boolean {
  if (!isPrefLeaf(node)) {
    const asSection = (node as PrefGroup).as === 'section';
    return depth === 1 ? asSection : depth === 2 && !asSection && isBundleNode(node);
  }
  if (node.kind === 'alias') return true;
  if (node.kind === 'atom' && depth === 2) return isMemberNode(node);
  return depth === 3 && isMemberNode(node);
}

/** Whether a Bundles tree takes `nodes` set down under the node at `parentPath` (`null` is the root). */
export function bundleTakes(parentPath: string | null, nodes: readonly SchemaNode[]): boolean {
  const depth = keysOf(parentPath).length + 1;
  return nodes.every((node) => bundleFitsAt(node, depth));
}

/** The path of every node of the Bundles tree `root` that sits where {@link bundleFitsAt} says it may not. */
function misplacedIn(root: SchemaRoot): Set<string> {
  const out = new Set<string>();
  const walk = (node: SchemaNode, path: string | null, depth: number): void => {
    for (const [key, kid] of Object.entries(childrenOf(node) ?? {})) {
      const at = joinPath(path, key);
      if (!bundleFitsAt(kid, depth)) out.add(at);
      walk(kid, at, depth + 1);
    }
  };
  walk(root, null, 1);
  return out;
}

/** Whether `next` places a node where a Bundles asset cannot read it, that `before` did not already hold there. */
export function breaksBundleShape(before: SchemaRoot, next: SchemaRoot): boolean {
  const was = misplacedIn(before);
  return [...misplacedIn(next)].some((path) => !was.has(path));
}
