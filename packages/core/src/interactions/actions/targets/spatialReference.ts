import type { NodeId, Scene } from 'core/scene/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { PointerContextValue } from '@weasel-js/routing/react';
import type { PoseFrame } from '../transforms/poseFrame';
import type { DrawnBoxes } from './drawnBoxes';
import type { ImmediateParams } from '@weasel-js/routing';
import type { AnyScene } from 'core/scene/anyScene';
import { rectFromPlane } from 'core/viewport/parallax';
import { planeOf } from '../planes/planeInput';
import { moveSources, reachedBy } from './selectionSubtree';

/**
 * A world-space place a selection transform lines up against — what align
 * aligns to, what flip mirrors about — other than the selection itself:
 *
 * - `'pointer'` — where the pointer is: the click's world point when a click
 *   invoked the action, otherwise the latest position in the `pointer` dep.
 * - `{ x, y, width?, height? }` — a world point, or a world rect when it has
 *   extent; a negative extent runs up or left from `x, y`.
 * - `{ node }` — that node's box as drawn (a key object; it does not move).
 */
export type SpatialReference =
  | 'pointer'
  | { x: number; y: number; width?: number; height?: number }
  | { node: NodeId };

/** Where `resolveSpatialReference` reads a reference's inputs. */
export interface SpatialReferenceSources {
  /** The pointer's world position, or `null` when it is over no canvas. */
  pointer(): { x: number; y: number } | null;
  /** A node's world box as drawn, or `null` when it is not in the scene. */
  nodeBounds(id: NodeId): Bounds | null;
}

/**
 * The world bounds `ref` names — a point comes back as a zero-size rect — or
 * `null` when it names nothing right now (no pointer, a missing node, a
 * malformed value).
 */
export function resolveSpatialReference(
  ref: SpatialReference | unknown,
  src: SpatialReferenceSources,
): Bounds | null {
  if (ref === 'pointer') {
    const p = src.pointer();
    return p ? { x: p.x, y: p.y, width: 0, height: 0 } : null;
  }
  if (typeof ref !== 'object' || ref === null) return null;
  if ('node' in ref) return src.nodeBounds((ref as { node: NodeId }).node);
  const r = ref as { x?: unknown; y?: unknown; width?: unknown; height?: unknown };
  if (!Number.isFinite(r.x) || !Number.isFinite(r.y)) return null;
  const width = r.width === undefined ? 0 : r.width;
  const height = r.height === undefined ? 0 : r.height;
  if (!Number.isFinite(width) || !Number.isFinite(height)) return null;
  const x = r.x as number;
  const y = r.y as number;
  const w = width as number;
  const h = height as number;
  // A rect drawn up or to the left of its origin names the same box.
  return { x: Math.min(x, x + w), y: Math.min(y, y + h), width: Math.abs(w), height: Math.abs(h) };
}

/**
 * Whether moving `item` would move the key object `ref` names, which stays put: `item` is the key, holds it, or
 * writes it or what its pose derives from. False for any reference other than `{ node }`. Align and flip leave
 * out every item this catches.
 */
export function movesKey(
  scene: AnyScene, ref: SpatialReference | unknown, item: string, expand: typeof moveSources = moveSources,
): boolean {
  if (typeof ref !== 'object' || ref === null || !('node' in ref)) return false;
  const key = (ref as { node: NodeId }).node;
  if (scene.get(key) === undefined) return false;
  if (item === key) return true;
  const reached = reachedBy(scene, item, expand);
  return reached.has(key) || [...drawnFrom(scene, key)].some((id) => id === item || reached.has(id));
}

/** Every node whose pose or path the key reads through its derivation chain. */
function drawnFrom(scene: AnyScene, key: NodeId): Set<string> {
  const out = new Set<string>();
  const visit = (id: string): void => {
    const node = scene.get(id as NodeId);
    if (node === undefined) return;
    if (node.derivePose === undefined && node.derivePath === undefined) return;
    const deps = node.dependsOn === 'children' ? scene.childrenOf(id as NodeId) : node.dependsOn ?? [];
    for (const dep of deps) {
      if (out.has(dep)) continue;
      out.add(dep);
      visit(dep);
    }
  };
  visit(key);
  return out;
}

/** The sources an immediate action resolves a reference from. A click's
 *  `world` param outranks the `pointer` dep. */
export function actionReferenceSources(
  params: Readonly<Pick<ImmediateParams, 'world'>> | undefined,
  pointer: PointerContextValue | undefined,
  scene: Scene<unknown, string, unknown>,
  frame: PoseFrame<unknown>,
  boxes: DrawnBoxes,
  view?: unknown,
): SpatialReferenceSources {
  return {
    pointer: () => {
      const world = params?.world;
      if (world) return world;
      const p = pointer?.get();
      return p ? p.world : null;
    },
    nodeBounds: (id) => {
      const node = scene.get(id);
      if (node === undefined) return null;
      const box = boxes.aabb(id, frame.world(id));
      const plane = planeOf(view, node.layer, scene.layers);
      return plane ? rectFromPlane(plane, box) : box;
    },
  };
}
