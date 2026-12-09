import { useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useLatest } from '@weasel-js/react';
import type { SelectionApi } from '@weasel-js/routing';
import { asNodeId, type Node, type NodeId, type Scene } from 'core/scene/types';
import { useLegalSelection } from 'core/selection/legalSelection';
import { readOnlySelection } from 'core/selection/readOnlySelection';
import { isSelectionApi, type SelectionFactory } from 'core/selection/selectionContract';
import { usePublishSceneSelection } from 'core/selection/usePublishSceneSelection';
import { viewerSelection } from 'core/selection/viewerSelection';
import type { SceneCanvasProps } from './props';

/**
 * The canvas's selection, published to any surrounding selection context.
 *
 * An api passed as `selection` wins. Otherwise an enabled preset's factory builds one over the scene from the
 * options passed as `selection`, so the selection an edit was made under rides on the scene's history entries and
 * undo can put it back; with no preset building one, the canvas keeps a selection nothing it runs writes
 * (`viewerSelection`). The options' `initial` seeds an empty scene.
 *
 * Everything the kit writes selection through (the `selection` dep, the adapter's `setSelection`, ops
 * committed through either) reads the returned api, so on an unselectable canvas every write path here is
 * closed. A caller's api kept off the scene holds what the scene's own selection would: only outermost ids
 * on every write, and a node an edit removes, hides or locks is dropped from it as the scene drops it from its
 * own. The caller's own api otherwise still writes as it did.
 */
export function useCanvasSelection<TData, TLayer extends string, TPose>(args: {
  scene: Scene<TData, TLayer, TPose>;
  props: Pick<SceneCanvasProps<TData, TLayer, TPose>, 'selection' | 'describeKind'>;
  selectable: boolean;
  /** The canvas's routing kind, published for each node unless `describeKind` is given. */
  kindOf: ((node: { kind: string; data: TData }) => string) | undefined;
  /** What an enabled preset builds the canvas's own selection with. */
  factory?: SelectionFactory;
}): SelectionApi {
  const { scene, selectable, kindOf, factory } = args;
  const { selection: given, describeKind } = args.props;
  const supplied = isSelectionApi(given) ? given : undefined;
  const options = isSelectionApi(given) ? undefined : given;
  const describe = useMemo(() => describeKind ?? (kindOf && ((node: Node<TData, TLayer, TPose>) => {
    const kind = kindOf(node);
    return kind === 'unknown' ? undefined : kind;
  })), [describeKind, kindOf]);
  const live = useLatest(options ?? {});
  const own = useMemo(() => (factory ? factory(scene, () => live.current) : viewerSelection(scene)), [factory, scene, live]);
  useSyncExternalStore(scene.subscribe, () => scene.getSelection());
  useSeed(scene, options?.initial);
  const base = useLegalSelection(supplied ?? own, scene);
  const selection = selectable ? base : readOnlySelection(base);
  usePublishSceneSelection(scene, selection.current as readonly NodeId[], describe);
  return selection;
}

/** Seed an empty `scene` with the `initial` passed beside it, once per scene, so returning to one does not seed it again:
 *  a scene that already holds a selection keeps it. In a layout effect, not during render, since the scene has other subscribers. */
function useSeed(scene: Scene<unknown, string, unknown> | Scene<never, never, never>, initial: readonly (NodeId | string)[] | undefined): void {
  const latest = useLatest(initial);
  const seeded = useRef(new WeakSet<object>()).current;
  useLayoutEffect(() => {
    if (seeded.has(scene)) return;
    seeded.add(scene);
    const ids = latest.current;
    if (ids && ids.length > 0 && scene.getSelection().length === 0) scene.setSelection(ids.map(asNodeId));
  }, [scene, latest, seeded]);
}
