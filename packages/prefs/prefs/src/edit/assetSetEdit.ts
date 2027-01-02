import { gainsSetting, moveLayoutNodes, removeLayoutNodes, renameLayoutKey } from './layoutEdit';
import { aliasesIn } from './aliases';
import {
  heldValuePaths, joinPath, moveNodes, outermost, parentPath, rebaseValuePaths, removeNode, removeNodes, renameKey, valueMoves,
  type SchemaRoot, type SchemaTarget, type ValueMove,
} from './schemaEdit';
import { assetOf, type Asset, type AssetSet } from './assetSet';
import { renameBundle, withOwnBundleIds } from './bundleEdit';
import { copyNodes } from './schemaCopy';
import { breaksBundleShape } from './bundleShape';

/** What an edit that renames and moves nothing passes {@link editAsset}: an attribute set, an add, a copy, a removal. */
export const NO_MOVES: readonly ValueMove[] = [];

/**
 * `layout` after its dialog went from `before` to `after`: its pointers follow `moves`, and one goes when the node its
 * path named went, a field inside an `object` leaf as much as a setting. A pointer a move rewrote stays whatever it
 * names now, as an alias in the dialog does, and one whose path named nothing before is left as it was.
 */
function following(layout: SchemaRoot, before: SchemaRoot, after: SchemaRoot, moves: readonly ValueMove[]): SchemaRoot {
  const followed = rebaseValuePaths(layout, moves);
  const now = aliasesIn(followed);
  const [held, holds] = [heldValuePaths(before), heldValuePaths(after)];
  const lost = aliasesIn(layout)
    .filter(([, was], i) => now[i]![1].of === was.of && held.has(was.of) && !holds.has(was.of))
    .map(([path]) => path);
  // Not `removeNodes`: it takes a removed node's tree path for a value path, and would drop a pointer naming a live setting there.
  return lost.reduce((root, path) => removeNode(root, path), followed);
}

/**
 * `assetSet` with the asset `id` holding `next`; `assetSet` itself when that asset is read-only, is a layout and
 * `next` would give it a setting of its own, or is a Bundles asset and `next` would place a node where no bundle
 * reads it (`bundleTakes`). Every layout over an edited dialog follows, read-only ones included.
 *
 * A `next` in which a setting was renamed or moved must come with `moves`, each from the value path it had to the
 * one it has, a `null` for a node that has none. Nothing is worked out from the two roots, so a pointer to a setting
 * whose move is left out is dropped as naming one that went. {@link renameInAsset}, {@link moveInAsset}, and
 * {@link removeInAsset} make those edits and pass what they moved; call this with {@link NO_MOVES} for the rest.
 */
export function editAsset(assetSet: AssetSet, id: string, next: SchemaRoot, moves: ReadonlyArray<ValueMove | null>): AssetSet {
  const asset = assetOf(assetSet, id);
  if (!asset || asset.readOnly || asset.root === next) return assetSet;
  if (asset.kind === 'layout' && gainsSetting(asset.root, next)) return assetSet;
  if (asset.kind === 'bundles' && breaksBundleShape(asset.root, next)) return assetSet;
  // The first move to match a path is the one it follows, and a setting's own outranks that of a group above it.
  const ordered = moves.filter((m) => m !== null).sort((a, b) => b[0].length - a[0].length);
  return {
    assets: assetSet.assets.map((a) => {
      if (a.id === id) return { ...a, root: next };
      if (asset.kind !== 'schema' || a.kind !== 'layout' || a.over !== id) return a;
      const root = following(a.root, asset.root, next, ordered);
      return root === a.root ? a : { ...a, root };
    }),
  };
}

function editable(assetSet: AssetSet, id: string): Asset | undefined {
  const asset = assetOf(assetSet, id);
  return asset?.readOnly ? undefined : asset;
}

/** `assetSet` with the node at `path` in the asset `id` under the key `nextKey`; `assetSet` itself for a read-only asset. */
export function renameInAsset(assetSet: AssetSet, id: string, path: string, nextKey: string): AssetSet {
  const asset = editable(assetSet, id);
  if (!asset) return assetSet;
  if (asset.kind === 'layout') return editAsset(assetSet, id, renameLayoutKey(asset.root, path, nextKey), NO_MOVES);
  if (asset.kind === 'bundles') return editAsset(assetSet, id, renameBundle(asset.root, path, nextKey), NO_MOVES);
  const renamed = renameKey(asset.root, path, nextKey);
  return editAsset(assetSet, id, renamed, valueMoves(asset.root, path, renamed, joinPath(parentPath(path), nextKey)));
}

/**
 * `assetSet` with the nodes at `paths` in the asset `id` moved to `target`, and `from` and `paths` as `moveNodes`
 * gives them. A read-only asset, or a move {@link editAsset} refuses, reads as a move that put nothing anywhere new.
 */
export function moveInAsset(
  assetSet: AssetSet, id: string, paths: readonly string[], target: SchemaTarget,
): { assetSet: AssetSet; from: string[]; paths: string[] } {
  const asset = editable(assetSet, id);
  if (!asset) return { assetSet, from: outermost(paths), paths: outermost(paths) };
  const isLayout = asset.kind === 'layout';
  const moved = isLayout ? moveLayoutNodes(asset.root, paths, target) : moveNodes(asset.root, paths, target);
  const moves = isLayout ? NO_MOVES : moved.from.flatMap((from, i) => valueMoves(asset.root, from, moved.root, moved.paths[i]!));
  const next = editAsset(assetSet, id, moved.root, moves);
  // A move editAsset refused put nothing anywhere new, and its paths must name rows in what comes back.
  if (next === assetSet) return { assetSet, from: outermost(paths), paths: outermost(paths) };
  return { assetSet: next, from: moved.from, paths: moved.paths };
}

/**
 * `assetSet` with copies of the nodes at `paths` in the asset `id` set down at `target`, and the copies' `paths`. In a
 * Bundles asset each bundle copied takes an id of its own. A read-only asset, or a copy {@link editAsset} refuses,
 * reads as one that made nothing.
 */
export function copyInAsset(assetSet: AssetSet, id: string, paths: readonly string[], target: SchemaTarget): { assetSet: AssetSet; paths: string[] } {
  const asset = editable(assetSet, id);
  if (!asset) return { assetSet, paths: [] };
  const copied = copyNodes(asset.root, paths, target);
  const made = asset.kind === 'bundles' ? withOwnBundleIds(copied.root, copied.paths) : copied;
  const next = editAsset(assetSet, id, made.root, NO_MOVES);
  return next === assetSet ? { assetSet, paths: [] } : { assetSet: next, paths: made.paths };
}

/** `assetSet` without the nodes at `paths` in the asset `id`; `assetSet` itself for a read-only asset. */
export function removeInAsset(assetSet: AssetSet, id: string, paths: readonly string[]): AssetSet {
  const asset = editable(assetSet, id);
  if (!asset) return assetSet;
  return editAsset(assetSet, id, asset.kind === 'layout' ? removeLayoutNodes(asset.root, paths) : removeNodes(asset.root, paths), NO_MOVES);
}
