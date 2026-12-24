import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { DevtoolsClient } from '../client';
import { createSceneTreeReader, TOP, type SceneTreeReader, type SceneTreeState } from './sceneTreeReader';

export interface SceneTree extends Pick<SceneTreeState, 'levels' | 'expanded'>, Pick<SceneTreeReader, 'setExpanded' | 'retry'> {
  /** Why the top level could not be read, such as a scene not mounted yet. */
  error: string | null;
  /** Why open branches could not be read again, each reason once; they keep the rows last read. */
  branchErrors: readonly string[];
  /** Whether any level's last read failed, which no notice will prompt another for: `retry` does. */
  failing: boolean;
}

/**
 * A root's scene tree, loaded a level at a time as branches open, and reloaded where it is in view when the scene
 * changes. `expanded` is the user's choice alone: a branch under a folded ancestor keeps it and is not read until the
 * ancestor reopens. Only the page saying a branch's node is gone closes it. A read that fails any other way says
 * nothing about the node, so its branch stays open with its last rows.
 */
export function useSceneTree(client: DevtoolsClient, rootId: string): SceneTree {
  const reader = useMemo(() => createSceneTreeReader(client, rootId), [client, rootId]);
  useEffect(() => reader.start(), [reader]);
  const { levels, expanded, errors } = useSyncExternalStore(reader.subscribe, reader.state, reader.state);
  const branchErrors = useMemo(
    () => [...new Set([...errors].filter(([parent]) => parent !== TOP).map(([, message]) => message))],
    [errors],
  );
  return {
    levels, expanded, branchErrors,
    error: errors.get(TOP) ?? null,
    failing: errors.size > 0,
    setExpanded: reader.setExpanded,
    retry: reader.retry,
  };
}
