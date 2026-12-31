import { transformPoint, invert, type Point } from '@weasel-js/geom';
import type { WorldPoint, NodeId } from '@weasel-js/routing';
import type { Scene } from 'core/scene/types';
import type { DrawnBoxes } from 'interactions/actions/targets/drawnBoxes';
import { nodeDescriptors, poseDescriptorOf } from 'interactions/actions/depTypes/poseDescriptorDep';
import { sceneBoxFrames, scenePoseFrame } from 'interactions/actions/transforms/poseFrame';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { AUTO_ORIGIN_PROJECTION, type OriginProjection } from 'interactions/gestures/shared/originProjection';
import type { ProbeReads } from './probes2d';
import type { SnapAnchors, SnapFrame } from './types';

/** {@link ProbeReads} over a canvas's scene, read when a session begins.
 *  `boxes` is the canvas's `drawnBoxes`, which alignment measures with too. */
export function sceneProbeReads(args: {
  scene: Scene<unknown, string, unknown>;
  boxes: DrawnBoxes;
  geometryAt?: (press: WorldPoint, ids: readonly string[]) => WorldPoint | null;
  /** How a pose's origin is read. Default `AUTO_ORIGIN_PROJECTION`. */
  originProjection?: OriginProjection<unknown>;
  /** Each node's snap anchors, in its box frame. */
  anchors?: SnapAnchors;
}): ProbeReads {
  const { scene } = args;
  const frame = scenePoseFrame(scene);
  const anchors = args.anchors;
  return {
    pose: (id) => (scene.get(id as NodeId) === undefined ? undefined : frame.world(id as NodeId)),
    drawnBox: (id, pose) => args.boxes.aabb(id, pose),
    origin: (pose) => (args.originProjection ?? AUTO_ORIGIN_PROJECTION).getOrigin(pose),
    ...(args.geometryAt ? { geometryAt: args.geometryAt } : {}),
    ...(anchors ? { anchors: worldAnchors(scene, anchors) } : {}),
  };
}

function worldAnchors(scene: Scene<unknown, string, unknown>, anchors: SnapAnchors): (id: string) => readonly Point[] {
  const frames = sceneSnapFrames(scene);
  return (id) => {
    const local = anchors(id);
    const frame = local?.length ? frames(id) : undefined;
    return local && frame ? local.map((p) => frame.toWorld(p)) : [];
  };
}

/** Each node's world rotation, read through its own descriptor the way a
 *  rotate reads its subject; undefined for a node that cannot turn. */
export function sceneRotations(
  scene: Scene<unknown, string, unknown>,
  descriptor?: PoseDescriptor<unknown>,
): (id: string) => number | undefined {
  const frame = scenePoseFrame(scene);
  const descriptorOf = nodeDescriptors(scene, poseDescriptorOf(descriptor));
  return (id) => {
    const node = scene.get(id as NodeId);
    if (!node) return undefined;
    const d = descriptorOf(id);
    if (!d.withRotation || !d.getRotation || d.supportsRotation?.(node.pose) === false) return undefined;
    return d.getRotation(frame.world(id as NodeId));
  };
}

/** Each node's box frame, as `SnapCollect.frameOf` hands it to a source. */
export function sceneSnapFrames(scene: Scene<unknown, string, unknown>): (id: string) => SnapFrame | undefined {
  const boxes = sceneBoxFrames(scene);
  return (id) => {
    const m = boxes(id);
    if (!m) return undefined;
    const back = invert(m);
    const through = (t: typeof m, p: Point): Point => {
      const [x, y] = transformPoint(t, p.x, p.y);
      return { x, y };
    };
    return { toWorld: (p) => through(m, p), toLocal: (p) => (back ? through(back, p) : null) };
  };
}

/** `ids` and every node under them: what a gesture moving `ids` carries. */
export function withSubtrees(scene: Scene<unknown, string, unknown>, ids: readonly string[]): string[] {
  const out = new Set<string>();
  const walk = (id: string): void => {
    if (out.has(id)) return;
    out.add(id);
    if (scene.get(id as NodeId) !== undefined) for (const c of scene.childrenOf(id as NodeId)) walk(c);
  };
  for (const id of ids) walk(id);
  return [...out];
}
