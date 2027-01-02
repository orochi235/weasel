import { atomRecordsOf, atomsIn, bundleKey, isBundleAt, presetOf, readBundles } from './bundleTree';
import { childrenOf, joinPath, keyOf, keysOf, nodeAt, parentPath, renameKey, setAttribute, type SchemaNode, type SchemaRoot } from './schemaEdit';

/** The id a bundle group keyed `key` by hand takes: the preset it was made from, where `key` is that id's own key. */
function idForKey(group: SchemaNode | undefined, key: string): string {
  const preset = presetOf(group);
  return preset !== undefined && key === bundleKey(preset) ? preset : key;
}

/**
 * `key`, or `key` with the first number from 2 after it, so that the id a bundle keyed so reads as is held by no
 * other bundle of `root`, in any package, nor by any atom, placed or only recorded: presets load bundles and atoms by
 * one set of ids, where keys are only per package. Given the `path` of the bundle being keyed, the key is free among
 * its section's other nodes too.
 */
export function freeBundleKey(root: SchemaRoot, key: string, path?: string): string {
  const group = path === undefined ? undefined : nodeAt(root, path);
  const held = new Set([
    ...readBundles(root).filter((b) => b.path !== path).map((b) => b.id),
    ...atomRecordsOf(root).map((a) => a.id),
    ...atomsIn(root).keys(),
  ]);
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

/**
 * `root` with each bundle at `paths`, and each bundle in a package's section at `paths`, made a new bundle: what a copy
 * is, which would otherwise hold its original's id and preset. Each takes an id no other bundle or atom holds and the
 * key that reads as it, as {@link freeBundleKey} gives, and no preset. Returns `paths` as they are after.
 */
export function withOwnBundleIds<R extends SchemaRoot>(root: R, paths: readonly string[]): { root: R; paths: string[] } {
  let next = root;
  const own = (path: string): string => {
    next = setAttribute(next, path, 'preset', undefined);
    const key = freeBundleKey(next, keyOf(path), path);
    const to = joinPath(parentPath(path), key);
    next = setAttribute(renameKey(next, path, key), to, 'bundle', key);
    return to;
  };
  const out = paths.map((path) => {
    if (isBundleAt(next, path)) return own(path);
    if (keysOf(path).length === 1) for (const key of Object.keys(childrenOf(nodeAt(next, path)!) ?? {})) if (isBundleAt(next, joinPath(path, key))) own(joinPath(path, key));
    return path;
  });
  return { root: next, paths: out };
}
