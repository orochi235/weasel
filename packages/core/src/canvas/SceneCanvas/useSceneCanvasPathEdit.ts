import type { ActiveMode } from '@weasel-js/modes';
import { useCallback, useEffect, useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import type { SceneCanvasApi } from '../extension/canvasExtension';
import type { Scene } from 'core/scene/types';
import type { SelectionApi } from '@weasel-js/routing';
import { heldMark } from 'domains/paths/selectedMark';
import { shownNodeOf } from 'domains/paths/nodeFrame';
import { isSelectedNode } from 'domains/paths/pathEditState';
import { editablePathIn } from '../deps/editAnchors';
import { usePathEditState, type UsePathEditStateOptions } from 'domains/paths/usePathEdit';
import type { SceneCanvasProps } from './props';

/**
 * The canvas's path-edit state, the handle's `setPathEdit` over it, and the select tool options that defer shift-click to it while
 * a path is being anchor-edited.
 */
export function useSceneCanvasPathEdit<TData, TLayer extends string, TPose>(args: {
  host: UsePathEditStateOptions['host'];
  opening: UsePathEditStateOptions['opening'];
  getActiveMode: (() => ActiveMode) | undefined;
  scene: Scene<TData, TLayer, TPose>;
  selection: SelectionApi;
  extensions: UsePathEditStateOptions['extensions'];
  selectTool: SceneCanvasProps<TData, TLayer, TPose>['selectTool'];
}) {
  const { getActiveMode, scene, selection, selectTool } = args;
  // `isAllowed` is absent, not a predicate, when no mode registry is wired: see `PathEditSource.isAllowed`.
  const pathEditState = usePathEditState({
    host: args.host, opening: args.opening,
    isAllowed: getActiveMode
      ? () => getActiveMode().allowedCapabilities.has('anchors.edit')
      : undefined,
    isSelectedNode: (id) => isSelectedNode(scene, selection, id),
    extensions: args.extensions,
  });

  const sceneRef = useLatest(scene as Scene<unknown, string, unknown>);
  useEffect(() => scene.subscribe(() => {
    const mark = pathEditState.getSelectedMark();
    if (mark && 'identity' in mark && !heldMark(
      mark, pathEditState.getExtensions(), shownNodeOf(sceneRef.current, pathEditState.getStoredId(), 'document'),
    )) pathEditState.setSelectedMark(null);
  }), [scene, sceneRef, pathEditState]);

  const { host } = args;
  useEffect(() => {
    if (!host?.setEditablePath) return undefined;
    host.setEditablePath((id) => editablePathIn(sceneRef.current, id, pathEditState.getExtensions()));
    return () => host.setEditablePath?.(null);
  }, [host, sceneRef, pathEditState]);

  const selectToolWithDefaults = useMemo(() => ({
    ...selectTool,
    // Shift-click belongs to the anchor selection while a path is being
    // anchor-edited; see `UseSelectToolOptions.extendClickLocked`. The prop declares no such field to override it.
    extendClickLocked: () => pathEditState.getEditingId() !== '',
  }), [selectTool, pathEditState]);

  // Writes only what differs from the stored id, masked or not: closing with no path stored is no write, so a host's
  // mode machine is left where it is, and closing a masked path clears it rather than letting it reopen.
  const setPathEdit = useCallback<SceneCanvasApi['setPathEdit']>((opening) => {
    // The state drops what belonged to another path, and the mark when anchors are selected.
    if (pathEditState.getStoredId() !== (opening?.id ?? '')) pathEditState.setEditingId(opening?.id ?? null);
    const anchors = opening?.anchors ?? [];
    if (opening || pathEditState.getSelectedAnchors().size > 0) pathEditState.setSelectedAnchors(new Set(anchors));
  }, [pathEditState]);

  return { pathEditState, selectToolWithDefaults, setPathEdit };
}
