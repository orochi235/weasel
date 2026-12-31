import { useSyncExternalStore } from 'react';
import { reachableInGroup, useEnteredGroup, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';

/** What the list asks of a scene: which ids it would select, and the tree that says what an entered group reaches. */
type ListScene = Pick<Scene<unknown, string>, 'selectable' | 'ancestorsOf' | 'get' | 'subscribe'>;

/** Of `ids`, those a row of the Boxes list may select: the ones the scene would select, being neither hidden nor
 *  locked, and that the entered group reaches, as picking, region selects, and Select All ask. A row, a Shift-click
 *  range, and a keyboard range all read this, and so does the order a range walks. */
export function listSelectable(scene: ListScene, group: NodeId | null, ids: readonly NodeId[]): NodeId[] {
  // Reach first: the scene drops a node from a set holding its group, which may be the very group entered.
  return [...scene.selectable(ids.filter((id) => reachableInGroup(scene, group, id)))];
}

/** The scene's entered group, rendering the caller again each time it changes. */
export function useEnteredGroupId(scene: ListScene): NodeId | null {
  const entered = useEnteredGroup(scene);
  return useSyncExternalStore(entered.subscribe, entered.get, entered.get);
}
