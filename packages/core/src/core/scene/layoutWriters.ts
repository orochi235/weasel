/**
 * Each scene's layout pose writer, kept off the public `Scene` so the
 * adapters built on {@link sceneMutators} can offer `setLayoutPose` without
 * the scene growing a method consumers would call.
 */
import { asNodeId, type NodeId } from './types';

type LayoutWrite = (id: string, pose: unknown) => void;

const writers = new WeakMap<object, LayoutWrite>();

/** Make `write` the way `scene` writes an arranged pose as a layout write. */
export function registerLayoutWriter(scene: object, write: LayoutWrite): void {
  writers.set(scene, write);
}

/** How `scene` writes an arranged pose; a plain `setPose` for a scene that registered none. */
export function layoutWriterOf<TPose>(scene: { setPose(id: NodeId, pose: TPose): void }): (id: string, pose: TPose) => void {
  return writers.get(scene) ?? ((id, pose) => scene.setPose(asNodeId(id), pose));
}
