import { bundleKey, isBundleAt, presetOf, readBundles } from './bundleTree';
import { childrenOf, joinPath, keyOf, nodeAt, parentPath, renameKey, setAttribute, type SchemaNode, type SchemaRoot } from './schemaEdit';

/** The id a bundle group keyed `key` by hand takes: the preset it was made from, where `key` is that id's own key. */
function idForKey(group: SchemaNode | undefined, key: string): string {
  const preset = presetOf(group);
  return preset !== undefined && key === bundleKey(preset) ? preset : key;
}

/**
 * `key`, or `key` with the first number from 2 after it, so that the id a bundle keyed so reads as is held by no
 * other bundle of `root`, in any package: ids are global, where keys are only per package. Given the `path` of the
 * bundle being keyed, the key is free among its section's other nodes too.
 */
export function freeBundleKey(root: SchemaRoot, key: string, path?: string): string {
  const group = path === undefined ? undefined : nodeAt(root, path);
  const held = new Set(readBundles(root).filter((b) => b.path !== path).map((b) => b.id));
  const siblings = path === undefined ? [] : Object.keys(childrenOf(nodeAt(root, parentPath(path))!) ?? {}).filter((k) => k !== keyOf(path));
  const free = (k: string): boolean => !siblings.includes(k) && !held.has(idForKey(group, k));
  if (free(key)) return key;
  let n = 2;
  while (!free(`${key}${n}`)) n++;
  return `${key}${n}`;
}

/**
 * `root` with the bundle group at `path` keyed `key`, chosen by hand, so it takes the id that key reads as: its
 * `bundle` field is rewritten, and a numbered key keeps the old id only where the editor numbered it on a collision.
 * Where another bundle holds that id, the key is numbered as {@link freeBundleKey} gives. Any other node is renamed as
 * `renameKey` renames it.
 */
export function renameBundle<R extends SchemaRoot>(root: R, path: string, key: string): R {
  if (!isBundleAt(root, path)) return renameKey(root, path, key);
  const free = freeBundleKey(root, key, path);
  const renamed = renameKey(root, path, free);
  const to = joinPath(parentPath(path), free);
  if (renamed === root) return renamed;
  return setAttribute(renamed, to, 'bundle', idForKey(nodeAt(renamed, to), free));
}
