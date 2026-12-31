/**
 * Level of detail in a 3D world: how large a box is drawn by the camera that sees it, and what a host's renderer draws
 * once each node has been given the rung its size reaches. The ladder, the hysteresis and the record of what each view
 * drew are core's; what is 3D is the measure.
 */
import {
  createLodWalk, drawnParts, DRAWS_CHILDREN, DRAWS_NOTHING, DRAWS_SELF, hiddenLayerIds, nodeAsShown, nodeShapesOf, partsAtRung, worldPoses,
  type LodOptions, type NodeShapes,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { transformPoint4, type Aabb, type Mat4, type Vec3 } from '@weasel-js/geom/3d';
import { worldPickIndex } from './pickIndex';
import type { Pose3 } from '../projection/pose3';
import { viewProjectionOf, type Viewport3d } from '../projection/project';
import { lodStateOf, viewportOf, type Node3d, type World3d } from '../world/world';

/**
 * Device pixels per world unit where `box` is drawn nearest the eye, for a world-to-clip matrix of either projection
 * drawing into a pane `height` CSS pixels tall at `dpr` device pixels each. A perspective one draws a unit larger the
 * nearer it is: the focal length in pixels over the depth of the box's nearest point, which counts as no nearer than
 * `near`. A parallel one draws every unit the same: its scale.
 */
export function pixelsPerUnitThrough(viewProjection: Mat4, box: Aabb, height: number, near: number, dpr = 1): number {
  const m = viewProjection;
  // Clip y per world unit along the screen's upward axis: the focal length in half panes, or a parallel view's scale.
  const focal = Math.hypot(m[1]!, m[5]!, m[9]!);
  // Clip w is linear in the world point, so it is least at a corner: the depth under perspective, and one otherwise.
  const parallel = m[3] === 0 && m[7] === 0 && m[11] === 0;
  let depth = Infinity;
  for (let i = 0; i < 8; i++) {
    const corner: Vec3 = { x: i & 1 ? box.max.x : box.min.x, y: i & 2 ? box.max.y : box.min.y, z: i & 4 ? box.max.z : box.min.z };
    depth = Math.min(depth, transformPoint4(m, corner)[3]);
  }
  return (focal * height * dpr) / (2 * (parallel ? depth : Math.max(near, depth)));
}

/** {@link pixelsPerUnitThrough} the camera of `viewport`. */
export function pixelsPerUnitAt(viewport: Viewport3d, box: Aabb, dpr = 1): number {
  return pixelsPerUnitThrough(viewProjectionOf(viewport), box, viewport.height, viewport.camera.near, dpr);
}

/** One thing for a host's renderer to draw. */
export interface Drawn3d<TData, TLayer extends string> {
  node: Node3d<TData, TLayer>;
  /** Where it is drawn, in the world. */
  pose: Pose3;
  /** How: `'full'`, `'box'` for its `box` filled in place of it and all it holds, or a rung its kind's painter declares. */
  rung: string;
  /** The world box its size was measured by: its own, with everything under it where it holds anything. `null` for one
   *  that occupies nothing, or whose box is not finite. */
  box: Aabb | null;
}

/** Options for {@link drawnNodes3d}. */
export interface DrawnNodes3dOptions {
  /** The view drawn. Default the surface's. */
  viewId?: string | null;
  /** Device pixels per CSS pixel of the pane. Default 1. */
  dpr?: number;
  /** `collapseBelowPx` for the groups with no ladder of their own. */
  options?: LodOptions;
  /** The painters whose ladders are read. Default the scene's. */
  shapes?: NodeShapes;
  /** Whether the view draws a scene layer, over the layer's own `visible`. */
  layerIsPainted?: (layer: string) => boolean;
}

/**
 * What a view of `world` draws, in tree order, each node at the rung its size on screen reaches. A node at `'none'`
 * is left out, and so is everything under one drawn at a rung that skips its children. With `World3d.lod` each rung
 * holds through a small change of size and is recorded there, where this world's picks and snaps read it; without, a
 * node takes the rung its size reaches. A node is measured by its world box's longest side, where the camera sees the box
 * nearest.
 */
export function drawnNodes3d<TData, TLayer extends string>(
  world: World3d<TData, TLayer>, opts: DrawnNodes3dOptions = {},
): Drawn3d<TData, TLayer>[] {
  const { scene } = world;
  const vp = viewportOf(world, opts.viewId);
  const viewProjection = viewProjectionOf(vp);
  const dpr = opts.dpr ?? 1;
  const index = worldPickIndex(world);
  const poseOf = worldPoses(scene, 'shown');
  const hidden = hiddenLayerIds(scene);
  const layerDraws = (layer: string) => hidden?.has(layer) !== true && opts.layerIsPainted?.(layer) !== false;
  const state = lodStateOf(world, opts.viewId);
  const boxes = new Map<string, Aabb | null>();
  const boxOf = (id: string) => {
    let box = boxes.get(id);
    if (box === undefined) boxes.set(id, box = index.reachOf(id));
    return box;
  };
  const walk = createLodWalk<Node3d<TData, TLayer>, Pose3>({
    shapes: opts.shapes ?? nodeShapesOf(scene), dpr,
    ...(opts.options ? { options: opts.options } : {}), ...(state ? { state } : {}),
    sizeOf: (node) => {
      const box = boxOf(node.id);
      return box === null ? Infinity : Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z);
    },
    pixelsPerUnitAt: (node) => {
      const box = boxOf(node.id);
      return box === null ? Infinity : pixelsPerUnitThrough(viewProjection, box, vp.height, vp.camera.near, dpr);
    },
  });
  const out: Drawn3d<TData, TLayer>[] = [];
  const visit = (id: NodeId): void => {
    const node = scene.get(id) as Node3d<TData, TLayer> | undefined;
    if (node === undefined) return;
    const own = drawnParts(nodeAsShown(scene.overrides, node), layerDraws(node.layer));
    if (own === DRAWS_NOTHING) return;
    const pose = poseOf(id);
    const pick = (own & DRAWS_SELF) === 0 ? null : walk.pick(node, pose);
    const parts = partsAtRung(own, pick);
    if (parts === DRAWS_NOTHING) return;
    if ((parts & DRAWS_SELF) !== 0) out.push({ node, pose, rung: pick?.rung ?? 'full', box: boxOf(id) });
    if ((parts & DRAWS_CHILDREN) !== 0) for (const child of scene.childrenOf(id)) visit(child);
  };
  for (const id of scene.roots) visit(id);
  walk.end();
  return out;
}
