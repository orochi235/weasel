import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import {
  assetOf, changedAsset, foldablePaths, createFolds, isTreeAsset, openAfterStep, pathsIn, type SchemaRoot, scopedPath,
  type ShownAsset, shownAssets, type AssetSet,
} from '@weasel-js/prefs/edit';
import { useEditorSelection, type EditorSelection } from '../useEditorSelection';

const NONE: readonly string[] = [];

/** Which of an asset set's assets the editor shows, and the reader's view of it: the rows selected and the rows open. */
export interface AssetView {
  asset: ShownAsset;
  expanded: ReadonlySet<string>;
  setExpanded: Dispatch<SetStateAction<Set<string>>>;
  selection: EditorSelection;
  /** Show the asset `id`, with nothing selected. */
  show(id: string): void;
  /** The selection as an undo step records it: `paths` of the asset shown, and what was selected in each other
   *  asset when it was last shown, so a step can restore the selection of whichever asset it changes. */
  recorded(paths: readonly string[]): string[];
  /** Take the selection a step of the history restores, for {@link AssetView.stepped} to apply. */
  restore(recorded: readonly string[]): void;
  /** After a step of the history from `before` to `after`: show the asset it changed, with the rows it restored. */
  stepped(before: AssetSet, after: AssetSet): void;
}

/**
 * The view of `assetSet`, which holds an asset to show, starting on the asset `startOn` names, or on its first. `opened` is the draft the editor mounts on, when it found
 * one, and `draftKey` the name each asset's folded rows are kept beside; with none they are kept while the editor is up.
 */
export function useAssetView(assetSet: AssetSet, opened: AssetSet | undefined, draftKey: string | undefined, startOn?: string): AssetView {
  const shown = (id: string): ShownAsset | undefined => {
    const found = assetOf(assetSet, id);
    return found && isTreeAsset(found) ? found : undefined;
  };
  const [assetId, setAssetId] = useState((startOn !== undefined && shown(startOn)?.id) || shownAssets(assetSet)[0]!.id);
  const asset = shown(assetId) ?? shownAssets(assetSet)[0]!;
  const schema = asset.root;
  // Every row starts open but the ones the reader folded last time.
  const folds = useMemo(() => createFolds(draftKey), [draftKey]);
  const startOpen = (id: string, root: SchemaRoot): Set<string> => {
    const folded = new Set(folds.open(id));
    return new Set(foldablePaths(root).filter((path) => !folded.has(path)));
  };
  const [expanded, setExpanded] = useState(() => startOpen(asset.id, (opened && assetOf(opened, asset.id)?.root) ?? schema));
  useEffect(() => {
    folds.save(asset.id, foldablePaths(schema).filter((id) => !expanded.has(id)));
  }, [folds, asset.id, schema, expanded]);
  // The rows open under each schema shown, for a step back to one to open what it brings back.
  const openAt = useRef(new WeakMap<SchemaRoot, ReadonlySet<string>>());
  useEffect(() => { openAt.current.set(schema, expanded); }, [schema, expanded]);
  const selection = useEditorSelection(schema, (rows) => setExpanded((e) => new Set([...e, ...rows])));
  // The asset shown left the set: switch to the one shown instead, as `show` would, so the gone asset's open rows
  // and selection don't carry over to it.
  if (asset.id !== assetId) {
    setAssetId(asset.id);
    setExpanded(startOpen(asset.id, schema));
    selection.set(NONE);
  }
  const restored = useRef<readonly string[] | null>(null);
  const selectedIn = useRef(new Map<string, readonly string[]>());
  const showing = (to: ShownAsset, paths: readonly string[], open = startOpen(to.id, to.root)) => {
    selectedIn.current.set(asset.id, selection.paths);
    setAssetId(to.id);
    setExpanded(open);
    selection.set(paths);
  };
  /** The rows open in `to` once a step from its root `before` shows it: the reader's folds, but each row the step
   *  brought back open or folded as it was when `to.root` was last shown. */
  const openAcross = (to: ShownAsset, before: SchemaRoot): Set<string> => {
    const open = startOpen(to.id, to.root);
    const was = openAt.current.get(to.root);
    if (!was) return open;
    const had = new Set(foldablePaths(before));
    for (const path of foldablePaths(to.root)) {
      if (had.has(path)) continue;
      if (was.has(path)) open.add(path);
      else open.delete(path);
    }
    return open;
  };
  return {
    asset,
    expanded,
    setExpanded,
    selection,
    show(id) {
      const to = shown(id);
      if (to && to.id !== asset.id) showing(to, NONE);
    },
    recorded: (paths) => [...new Map(selectedIn.current).set(asset.id, paths)]
      .flatMap(([id, held]) => held.map((path) => scopedPath(id, path))),
    restore(recorded) { restored.current = recorded; },
    stepped(before, after) {
      const kept = restored.current;
      restored.current = null;
      const changed = assetOf(after, changedAsset(before, after) ?? asset.id);
      const to = changed && isTreeAsset(changed) ? changed : asset;
      // A step keeps every asset's selection from when it was made or left; the one it lands on takes its own.
      const paths = kept ? pathsIn(to.id, kept) : NONE;
      const was = assetOf(before, to.id)?.root ?? to.root;
      if (to.id !== asset.id) {
        showing(to, paths, openAcross(to, was));
        return;
      }
      setExpanded((open) => openAfterStep(open, was, openAt.current.get(to.root), to.root));
      if (kept) selection.set(paths);
    },
  };
}
