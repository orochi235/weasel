/**
 * How each scene takes a layout's writes, kept off the public `Scene` so the
 * adapters built on {@link sceneMutators} can offer `setLayoutPose` and
 * `noteArranged` without the scene growing methods consumers would call.
 */
import { documentScene } from '../sessions/editingSession';
import { asNodeId } from '../types';
import type { NodeId } from '@weasel-js/routing';

interface LayoutWrites {
  /** Run `fn` with the pose writes it makes reported as a layout's. */
  bracket<T>(fn: () => T): T;
  /** Run `fn` as layout writes that no layout pass answers. */
  restore<T>(fn: () => T): T;
  /** Take `ids`, containers the open edit's writes have arranged, out of what its own layouts are to arrange. */
  noteArranged(ids: readonly NodeId[]): void;
  handlerInstalled(): boolean;
}

const layoutWrites = new WeakMap<object, LayoutWrites>();

/** Make `writes` the way `scene` takes a layout's writes. */
export function registerLayoutWrites(scene: object, writes: LayoutWrites): void {
  layoutWrites.set(scene, writes);
}

/** How `scene` hears which containers an edit arranged itself; nothing for a scene that takes no layout's writes. */
export function arrangedNoteOf(scene: object): (ids: readonly string[]) => void {
  return (ids) => layoutWrites.get(documentScene(scene))?.noteArranged(ids.map(asNodeId));
}

/** How `scene` writes an arranged pose: its own `setPose`, inside the bracket of the document it reads, so an
 *  editing session or a document reading reports a layout write and a read-only session still refuses. A plain
 *  `setPose` for a scene with no bracket. */
export function layoutWriterOf<TPose>(scene: { setPose(id: NodeId, pose: TPose): void }): (id: string, pose: TPose) => void {
  const writes = layoutWrites.get(documentScene(scene));
  const write = (id: string, pose: TPose): void => scene.setPose(asNodeId(id), pose);
  return writes === undefined ? write : (id, pose) => writes.bracket(() => write(id, pose));
}

export function withLayoutRestore<T>(scene: object, fn: () => T): T {
  const writes = layoutWrites.get(documentScene(scene));
  return writes === undefined ? fn() : writes.restore(fn);
}

export function hasCustomArrivals(scene: object): boolean {
  return layoutWrites.get(documentScene(scene))?.handlerInstalled() ?? false;
}
