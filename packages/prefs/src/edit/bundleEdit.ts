import { bundleKey, isBundleAt } from './bundleTree';
import { joinPath, nodeAt, parentPath, renameKey, setAttribute, type SchemaNode, type SchemaRoot } from './schemaEdit';

/** The id of the preset a bundle group was made from, which no edit changes; `undefined` for one made in the editor. */
export const presetOf = (group: SchemaNode | undefined): string | undefined => (group as { preset?: string } | undefined)?.preset;

/** The id a bundle group keyed `key` by hand takes: the preset it was made from, where `key` is that id's own key. */
function idForKey(group: SchemaNode | undefined, key: string): string {
  const preset = presetOf(group);
  return preset !== undefined && key === bundleKey(preset) ? preset : key;
}

/**
 * `root` with the bundle group at `path` keyed `key`, chosen by hand, so it takes the id that key reads as: its
 * `bundle` field is rewritten, and a numbered key keeps the old id only where the editor numbered it on a collision.
 * Any other node is renamed as `renameKey` renames it.
 */
export function renameBundle<R extends SchemaRoot>(root: R, path: string, key: string): R {
  const renamed = renameKey(root, path, key);
  const to = joinPath(parentPath(path), key);
  if (renamed === root || !isBundleAt(renamed, to)) return renamed;
  return setAttribute(renamed, to, 'bundle', idForKey(nodeAt(renamed, to), key));
}
