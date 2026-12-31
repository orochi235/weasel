/** The edits the asset editor makes to the asset it shows, and how each one leaves the selection and the open rows. */
import type { Dispatch, SetStateAction } from 'react';
import {
  aliasNodes, assetOf, type AssetSet, copyInAsset, editAsset, freeBundleKey, isBundleAt, joinPath, type LinkRule, moveInAsset, NO_MOVES,
  parentPath, rebasePaths, removeInAsset, renameInAsset, type SchemaRoot, type SchemaTarget,
} from '@weasel-js/prefs/edit';
import { branchesOf } from '../structure/branchesOf';
import { setDefaults, type DefaultEdit } from '../attributes/defaults';
import { heirAfter, removedPaths, rowsAround } from '../structure/heirAfter';
import type { EditorSelection } from '../useEditorSelection';

/** What an edit reads as it runs: the asset set, the shown asset's root, and the paths selected in it. */
export interface AssetEditTarget {
  assetSet: AssetSet;
  schema: SchemaRoot;
  paths: readonly string[];
}

/** Where an edit's result is shown: the rows it selects and the branches it opens. */
export interface EditFollow {
  selection: Pick<EditorSelection, 'set' | 'rebase'>;
  setExpanded: Dispatch<SetStateAction<Set<string>>>;
  /** The rows a filter keeps drawn, which a removal hands the selection on among; `null` with no filter. */
  filtered(): ReadonlySet<string> | null;
  /** Whether a drop leaves the selection where it was. */
  keepsSelection(): boolean;
  select(paths: readonly string[]): void;
  /** Select `paths`, opening the branches above them. */
  reveal(paths: readonly string[]): void;
}

/** The coalesce key of an edit to the attributes of the nodes at `paths`. */
export const attrKeyOf = (paths: readonly string[]): string => `attr:${[...paths].sort().join(',')}`;

/**
 * The edits to asset `assetId`, each written as one step with `write`. `expanded` is the rows open now, `links` what
 * an alias drop sets down, and `pageless` `holdsPages`'s.
 */
export function createAssetEdits(
  assetId: string,
  current: () => AssetEditTarget,
  write: (next: AssetSet, coalesceKey?: string) => void,
  links: LinkRule,
  expanded: ReadonlySet<string>,
  pageless: boolean,
  follow: EditFollow,
) {
  const { selection, setExpanded, filtered, keepsSelection, select, reveal } = follow;
  // A key names its asset, so the same path edited in two of them close together is two steps.
  const coalesce = (key?: string) => (key === undefined ? undefined : `${assetId}:${key}`);
  /** Whether there was anything to commit: an asset that takes no edit gives the asset set back. */
  const commit = (next: SchemaRoot, coalesceKey?: string): boolean => {
    const ws = current().assetSet;
    const edited = editAsset(ws, assetId, next, NO_MOVES);
    if (edited === ws) return false;
    write(edited, coalesce(coalesceKey));
    return true;
  };
  // `restore` is the selection to go back to where the drop keeps it: a drag begun in the preview selected its row on the press.
  const moveTo = (paths: readonly string[], target: SchemaTarget, restore?: readonly string[]) => {
    const ws = current().assetSet;
    const moved = moveInAsset(ws, assetId, paths, target);
    // Dropped where it already was: nothing to step back from, but the press still selected what it dragged.
    if (moved.assetSet === ws) {
      if (keepsSelection() && restore !== undefined) selection.set(restore);
      return;
    }
    write(moved.assetSet);
    const moves = moved.from.map((f, i) => [f, moved.paths[i]!] as const);
    setExpanded((e) => rebasePaths(e, moves));
    // A selection left where it was still has to follow its nodes to their new paths.
    if (keepsSelection()) {
      if (restore !== undefined) selection.set(restore);
      selection.rebase(moves);
    }
    else reveal(moved.paths);
  };
  const openMade = (root: SchemaRoot, paths: readonly string[]) => {
    const made = branchesOf(root, paths);
    if (made.length > 0) setExpanded((e) => new Set([...e, ...made]));
  };
  const copyTo = (paths: readonly string[], target: SchemaTarget, restore?: readonly string[]) => {
    const ws = current().assetSet;
    const copied = copyInAsset(ws, assetId, paths, target);
    if (copied.assetSet === ws) return;
    write(copied.assetSet);
    openMade(assetOf(copied.assetSet, assetId)!.root, copied.paths);
    if (keepsSelection() && restore !== undefined) selection.set(restore);
    reveal(copied.paths);
  };
  const aliasTo = (paths: readonly string[], target: SchemaTarget, restore?: readonly string[]) => {
    const made = aliasNodes(current().schema, paths, target, links);
    if (!commit(made.root)) return;
    openMade(made.root, made.paths);
    if (keepsSelection() && restore !== undefined) selection.set(restore);
    reveal(made.paths);
    return made.paths;
  };
  // One value dragged through a control is one step back.
  const setDefaultsFrom = (edits: readonly DefaultEdit[]) =>
    commit(setDefaults(current().schema, edits), `default:${edits.map(([path]) => path.join('.')).join(',')}`);
  const remove = () => {
    const { paths, assetSet: ws, schema } = current();
    if (paths.length === 0) return;
    const next = removeInAsset(ws, assetId, paths);
    if (next === ws) return;
    const left = assetOf(next, assetId)?.root;
    const heir = heirAfter(schema, rowsAround(schema, paths, expanded, pageless), left ? removedPaths(schema, left) : paths, filtered());
    write(next);
    select(heir === null ? [] : [heir]);
  };
  const rename = (path: string, typed: string) => {
    const ws = current().assetSet;
    const next = renameInAsset(ws, assetId, path, typed);
    if (next === ws) return;
    write(next, coalesce(attrKeyOf(current().paths)));
    // A bundle takes the key its id is free under, which may be the typed one numbered.
    const asset = assetOf(ws, assetId);
    const key = asset?.kind === 'bundles' && isBundleAt(asset.root, path) ? freeBundleKey(asset.root, typed, path) : typed;
    const to = joinPath(parentPath(path), key);
    setExpanded((e) => rebasePaths(e, [[path, to]]));
    selection.rebase([[path, to]]);
  };
  return { commit, moveTo, copyTo, aliasTo, setDefaultsFrom, remove, rename };
}
