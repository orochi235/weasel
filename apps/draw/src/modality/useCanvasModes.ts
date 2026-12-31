import {
  asNodeId, effectSourceFor, hasEditablePath, nodeShapesOf, createModeTriggersContribution, type Contribution,
  type PathEditHost,
} from '@weasel-js/core';
import type { SelectionApi } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { DrawScene } from '../drawDocument';
import { canEnterModeOn, enterModeOn } from '@weasel-js/modes';
import type { ModeMachine } from '@weasel-js/modes';
import { modalityShortcuts } from './shortcuts';

/** What `<SceneCanvas>` takes to enter and leave the machine's modes. */
export interface CanvasModes {
  /** Each mode's declared shortcuts and double-click entry, for `ambient`. */
  ambient: readonly Contribution[];
  /** The path being anchor-edited is the path-edit mode's target, read from the machine. */
  pathEdit: PathEditHost;
}

/** The path Enter opens for `ids`: one selected shape path edit can open (a path, or a mark drawn from its rect or
 *  polygon pose), or the unlocked path a selected effect hides. */
export function pathToEdit(scene: DrawScene, ids: readonly string[]): string | null {
  const [id, ...rest] = ids;
  if (id === undefined || rest.length > 0) return null;
  const target = effectSourceFor(scene, asNodeId(id), 'path') ?? id;
  if (scene.isLocked(asNodeId(target))) return null;
  const node = scene.get(asNodeId(target));
  return hasEditablePath(node, nodeShapesOf(scene)) || (node?.data as { path?: unknown } | undefined)?.path != null ? target : null;
}

/**
 * In normal mode a path with anchors is left to the canvas's `enterPathEdit`, which opens it; one
 * without still takes path-edit, as Enter does. From any other mode the trigger takes both.
 */
export function useCanvasModes(
  machine: ModeMachine,
  scene: DrawScene,
  selection: SelectionApi,
  pathEdit: PathEditHost,
): CanvasModes {
  const entry = useLatest({
    pathToEdit: (): string | null => pathToEdit(scene, selection.get()),
    selection: (): readonly string[] => selection.get(),
  });
  const keys = useMemo(() => modalityShortcuts(machine, {
    pathToEdit: () => entry.current.pathToEdit(),
    selection: () => entry.current.selection(),
  }), [machine, entry]);

  const triggers = useMemo(() => createModeTriggersContribution(machine.registry, {
    canEnter: (id, target) => canEnterModeOn(machine, id, target) && !(
      id === 'path-edit' && machine.registry.current().id === 'normal' && hasEditablePath(scene.get(asNodeId(target)), nodeShapesOf(scene))
    ),
    enter: (id, target) => enterModeOn(machine, id, target),
  }), [machine, scene]);

  const ambient = useMemo(() => [keys, triggers], [keys, triggers]);
  return { ambient, pathEdit };
}

/**
 * What the breadcrumb calls the node the current mode is on: its label, its text, or its id. Read
 * again whenever the mode or the scene changes, so it follows a rename or the text being typed.
 */
export function useModeTargetLabel(machine: ModeMachine, scene: DrawScene): string | null {
  const { registry } = machine;
  const subscribe = useCallback((fn: () => void) => {
    const offMode = registry.subscribe(fn);
    const offScene = scene.subscribe(fn);
    return () => { offMode(); offScene(); };
  }, [registry, scene]);
  const read = useCallback((): string | null => {
    const targetId = machine.getActiveTargetId();
    if (!targetId) return null;
    const data = scene.get(asNodeId(targetId))?.data;
    return data?.label || data?.text || targetId;
  }, [machine, scene]);
  return useSyncExternalStore(subscribe, read, read);
}
