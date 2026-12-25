/**
 * Each scene's layout bracket, kept off the public `Scene` so the adapters
 * built on {@link sceneMutators} can offer `setLayoutPose` without the scene
 * growing a method consumers would call.
 */
import { documentScene } from './editingSession';
import { asNodeId, type NodeId } from './types';

/** Run `fn` with the pose writes it makes reported as a layout's. */
type LayoutBracket = <T>(fn: () => T) => T;

const brackets = new WeakMap<object, LayoutBracket>();

/** Make `bracket` the way `scene`'s pose writes are reported as a layout's. */
export function registerLayoutBracket(scene: object, bracket: LayoutBracket): void {
  brackets.set(scene, bracket);
}

/** How `scene` writes an arranged pose: its own `setPose`, inside the bracket of the document it reads, so an
 *  editing session or a document reading reports a layout write and a read-only session still refuses. A plain
 *  `setPose` for a scene with no bracket. */
export function layoutWriterOf<TPose>(scene: { setPose(id: NodeId, pose: TPose): void }): (id: string, pose: TPose) => void {
  const bracket = brackets.get(documentScene(scene));
  const write = (id: string, pose: TPose): void => scene.setPose(asNodeId(id), pose);
  return bracket === undefined ? write : (id, pose) => bracket(() => write(id, pose));
}
