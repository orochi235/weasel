/** How a scene tells its readers it changed. */
import type { Notifier } from './notifier';
import type { SceneTouchesMembers } from './sceneTouches';

/** The members a scene tells its readers it changed through: a subscription and two version counters. */
export interface SceneChanges extends SceneTouchesMembers {
  /** Hear every change, a change of selection included. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** Monotonically increasing version, 1 for a scene no write has touched. Snapshot for
   *  `useSyncExternalStore`. */
  getVersion(): number;
  /** {@link SceneChanges.getVersion} less the changes that only moved the selection: unmoved
   *  across a notice that changed nothing else. */
  getContentVersion(): number;
}

/** {@link SceneChanges.getContentVersion} over a notifier and its selection's own count of changes: the one answer
 *  to whether a notice changed anything but the selection. */
export function contentVersionOf(notifier: Pick<Notifier, 'version'>, selection: { changes(): number }): () => number {
  return () => notifier.version() - selection.changes();
}

/** A scene's change members, over its notifier and its selection's own count of changes. */
export function sceneChanges(notifier: Notifier, selection: { changes(): number }): Omit<SceneChanges, 'changesSince' | 'childrenVersion'> {
  return {
    subscribe: notifier.subscribe,
    getVersion: notifier.version,
    getContentVersion: contentVersionOf(notifier, selection),
  };
}
