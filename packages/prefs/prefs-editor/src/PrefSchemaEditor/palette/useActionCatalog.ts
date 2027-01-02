import { useMemo, useState } from 'react';
import type { PrefGroup } from '@weasel-js/prefs';
import {
  addNode, catalogOf, childrenOf, dissolve, editAsset, fileActions, joinPath, keyOf, moveNodes, NO_CATALOG, NO_MOVES,
  nodeAt, parentPath, pathsIn, type SchemaRoot, type SchemaTarget, scopedPath, uniqueKey, type AssetSet,
} from '@weasel-js/prefs/edit';
import type { EditorAction } from './editorActions';
import type { FoldState } from '../structure/rowSearch';
import { rowsAbove, useEditorSelection } from '../useEditorSelection';

/** The host's actions as the Actions pane lists them, and what the pane does to the list. */
export interface ActionCatalog {
  actions: readonly EditorAction[];
  /** The asset set's catalog with every action it does not hold yet filed into it, or one made of the actions
   *  alone where the asset set holds none. */
  root: PrefGroup;
  /** The asset set holds a catalog that takes edits. Without one the list is the registry's, and nothing sorts it. */
  editable: boolean;
  /** The rows selected, by tree path, the newest last. */
  selected: readonly string[];
  /** The groups folded in the pane's tree. */
  folds: FoldState;
  /** Take what the pane's tree reports as selected. */
  pick(ids: Iterable<string>): void;
  clear(): void;
  /** The rows selected as an undo step records them, beside the shown asset's: none where the catalog is no asset. */
  recorded(): string[];
  /** Select the rows a step of the history restores, opening the groups above any not selected already, of what {@link ActionCatalog.recorded} gave. */
  restore(recorded: readonly string[]): void;
  /** Set `next` in place of `root`, as one step back; steps that share a `coalesceKey` close together are one. */
  commit(next: SchemaRoot, coalesceKey?: string): void;
  /** Move the rows at `paths`, opening the groups above where they land. */
  move(paths: readonly string[], target: SchemaTarget): void;
  /** Add an empty group after the newest selected row, or at the end, and select it, opening the groups above it. */
  addGroup(): void;
  /** Take the selected rows out, as far as `dissolve` does. */
  remove(): void;
}

/**
 * The catalog of `actions` in `assetSet`; `null` with no way to know which actions exist. `current` is the
 * asset set as of the event in hand, `write` commits an edited one, and `onPick` is told when a row is picked.
 */
export function useActionCatalog({ assetSet, current, actions, write, onPick }: {
  assetSet: AssetSet;
  current(): AssetSet;
  actions: readonly EditorAction[] | null;
  write(next: AssetSet, coalesceKey?: string): void;
  onPick(): void;
}): ActionCatalog | null {
  const asset = catalogOf(assetSet);
  const held = (asset?.root as PrefGroup | undefined) ?? NO_CATALOG;
  const root = useMemo(() => fileActions(held, actions ?? []), [held, actions]);
  const folds = useState<ReadonlySet<string>>(new Set());
  const unfold = (rows: readonly string[]): void => folds[1]((folded) => new Set([...folded].filter((row) => !rows.includes(row))));
  const selection = useEditorSelection(root, unfold);
  if (actions === null) return null;
  const editable = asset !== undefined && asset.readOnly !== true;
  const commit = (next: SchemaRoot, coalesceKey?: string): void => {
    if (!asset || next === root) return;
    const edited = editAsset(current(), asset.id, next, NO_MOVES);
    if (edited !== current()) write(edited, coalesceKey === undefined ? undefined : `${asset.id}:${coalesceKey}`);
  };
  return {
    actions,
    root,
    editable,
    selected: selection.paths,
    folds,
    pick(ids) {
      selection.pick(ids);
      onPick();
    },
    clear: () => selection.set([]),
    recorded: () => (asset ? selection.paths.map((path) => scopedPath(asset.id, path)) : []),
    restore(recorded) {
      if (!asset) return;
      const paths = pathsIn(asset.id, recorded);
      // A row selected all along stays under a fold the reader closed over it.
      unfold(rowsAbove(paths.filter((path) => !selection.paths.includes(path))));
      selection.set(paths);
    },
    commit,
    move(paths, target) {
      const moved = moveNodes(root, paths, target);
      commit(moved.root);
      selection.rebase(moved.from.map((from, i) => [from, moved.paths[i]!] as const));
      unfold(rowsAbove(moved.paths));
    },
    addGroup() {
      const lead = selection.lead !== null && nodeAt(root, selection.lead) ? selection.lead : null;
      const parent = lead === null ? null : parentPath(lead);
      const kids = childrenOf(nodeAt(root, parent) ?? root) ?? {};
      const key = uniqueKey(kids, 'group');
      commit(addNode(root, parent, key, { name: 'New group', description: '', children: {} }, lead === null ? undefined : Object.keys(kids).indexOf(keyOf(lead)) + 1));
      selection.reveal([joinPath(parent, key)]);
      onPick();
    },
    remove: () => commit(dissolve(root, selection.paths, actions)),
  };
}
