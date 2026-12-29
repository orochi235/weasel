/**
 * Where an edge label and its edge's route are, in the label's own frame and in world.
 *
 * A label's stored pose, and the route its derivation reads, are in the frame of the label's parent; a pointer and a
 * hit region are in world. The label drag layer and the drag both read a label through here, so the box a press lands
 * on and the label the drag moves agree.
 */
import { composeWorldPose, documentDepOf, documentPose, sceneViewPoseAdapter, type Bounds as FramedBounds, type AnyScene } from '@weasel-js/core';
import type { Path, Vec2 } from '@weasel-js/core/math';
import { boxFrameOf, invert, multiply, poseLinearOf, transformPath, transformPoint, type Affine } from '@weasel-js/geom';
import { labelRoute } from './labels/route';
import { AUTO_LAYOUT_FRAME } from './layoutFrame';
import type { Bounds } from './outline';

/** A label and its edge's route as the document holds them. */
export interface LabelPlace {
  /** The label's stored pose, in its parent's frame. */
  pose: unknown;
  /** The label's box in its parent's frame. */
  box: Bounds;
  /** The edge's route in the label's parent's frame, as the label's derivation reads it: without its line jumps. */
  path: Path;
  /** The label's parent's frame to world; `null` where the two are the same. */
  toWorld: Affine | null;
  /** World to the label's parent's frame; `null` where the two are the same. */
  toLocal: Affine | null;
  /** The label's box where it is drawn: its world box before its turn, with the `rotation` and `transform` that turn it,
   *  about its center. */
  worldBox: FramedBounds;
  /** The edge's route in world. */
  worldPath: Path;
}

const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-12;
const isIdentity = (m: Affine): boolean =>
  near(m[0], 1) && near(m[1], 0) && near(m[2], 0) && near(m[3], 1) && near(m[4], 0) && near(m[5], 0);

/** `pose` read as a framed box: its box, and its rotation and `transform` when it has them. */
function framedOf(pose: unknown): FramedBounds {
  const box = AUTO_LAYOUT_FRAME.box(pose);
  const rotation = AUTO_LAYOUT_FRAME.rotation?.(pose) ?? 0;
  const linear = poseLinearOf(pose);
  return { ...box, ...(rotation !== 0 ? { rotation } : {}), ...(linear !== null ? { transform: linear } : {}) };
}

/**
 * Label `labelId` on edge `edgeId` at the poses and route the document holds, with no in-flight gesture counted, or
 * `null` when either is missing, the edge derives no route, or the label's parent frame is singular. Its parent frames
 * compose with the view’s scroll offsets.
 */
export function labelPlaceOf(scene: AnyScene, labelId: string, edgeId: string): LabelPlace | null {
  const node = scene.get(labelId as never);
  const edge = scene.get(edgeId as never);
  if (node === undefined || edge === undefined || !Array.isArray(node.dependsOn) || node.dependsOn.length !== 1 || node.dependsOn[0] !== edgeId) return null;
  const drawn = documentDepOf(scene as never, edgeId as never, node as never)?.path ?? null;
  if (drawn === null) return null;
  const path = labelRoute(edge, drawn);
  const pose = documentPose(scene as never, node as never);
  const box = AUTO_LAYOUT_FRAME.box(pose);
  const world = node.parent == null ? pose
    : composeWorldPose(sceneViewPoseAdapter(scene), labelId, scene.composition.compose);
  if (world === pose) return { pose, box, path, toWorld: null, toLocal: null, worldBox: framedOf(pose), worldPath: path };
  const local = boxFrameOf(pose);
  const inWorld = boxFrameOf(world);
  const back = local === null ? null : invert(local);
  if (back === null || inWorld === null) return null;
  const toWorld = multiply(inWorld, back);
  if (isIdentity(toWorld)) return { pose, box, path, toWorld: null, toLocal: null, worldBox: framedOf(world), worldPath: path };
  const toLocal = invert(toWorld);
  if (toLocal === null) return null;
  return { pose, box, path, toWorld, toLocal, worldBox: framedOf(world), worldPath: transformPath(path, toWorld) };
}

/** `p` carried by `m`, or `p` itself for no map. */
export function carried(m: Affine | null, p: Vec2): Vec2 {
  if (m === null) return p;
  const [x, y] = transformPoint(m, p.x, p.y);
  return { x, y };
}
