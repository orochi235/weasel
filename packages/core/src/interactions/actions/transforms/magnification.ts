import { transformPoint, invert, type Affine, type Point } from '@weasel-js/geom';
import { magnificationOf } from '@weasel-js/quantity';
import { sceneDeclaredScopes } from 'core/scene/nodeFields/unitScopes';
import type { Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { sceneBoxFrames, scenePoseFrame } from './poseFrame';

/** A container whose children are drawn at a size its unit scopes do not declare. */
export interface UndeclaredMagnification {
  id: NodeId;
  /** How large its children's frame is drawn in world, on each of its axes. */
  drawn: { x: number; y: number };
  /** The magnification its scope chain declares: every `drawnAt`, multiplied. */
  declared: number;
}

const differs = (a: number, b: number, tolerance: number): boolean => Math.abs(a / b - 1) > tolerance;

/**
 * Every container in `scene` whose children are drawn magnified, by a scale
 * `transform` on it or above it, by more or less than the `drawnAt` of the unit
 * scopes it sits in and declares. Only containers under some declared scope
 * are read: a scene stating no units says nothing about what size it draws at.
 */
export function undeclaredMagnifications(
  scene: Scene<unknown, string, unknown>,
  tolerance = 1e-6,
): UndeclaredMagnification[] {
  const frames = sceneBoxFrames(scene);
  const out: UndeclaredMagnification[] = [];
  for (const id of scene.nodes.keys()) {
    if (scene.childrenOf(id).length === 0) continue;
    const scopes = sceneDeclaredScopes(scene, id, { inclusive: true });
    if (scopes.length === 0) continue;
    const f = frames(id);
    if (f === null) continue;
    const drawn = { x: Math.hypot(f[0], f[1]), y: Math.hypot(f[2], f[3]) };
    const declared = magnificationOf(scopes);
    if (differs(drawn.x, declared, tolerance) || differs(drawn.y, declared, tolerance)) out.push({ id, drawn, declared });
  }
  return out;
}

/**
 * Which frame a world point lands in: built once over `scene` as it stands, it
 * gives the topmost node declaring a unit scope whose drawn box holds the
 * point, edges included, or `null` outside them all. A length between points
 * read in their frames' shared scope chain (`sceneMagnification` with
 * `inclusive`) is the length they were modeled at.
 */
export function createUnitFrameLookup(scene: Scene<unknown, string, unknown>): (p: Point) => NodeId | null {
  const frames = sceneBoxFrames(scene);
  const poses = scenePoseFrame(scene);
  const boxes: { id: NodeId; toLocal: Affine; width: number; height: number }[] = [];
  for (const node of scene.renderOrderNodes()) {
    if (scene.isHidden(node.id) || (node as { units?: unknown }).units === undefined) continue;
    const frame = frames(node.id);
    const toLocal = frame && invert(frame);
    // An unplaced node (a null pose) has no box: `frames` already answered null for it.
    if (!toLocal) continue;
    const { width, height } = (poses.world(node.id) ?? {}) as { width?: unknown; height?: unknown };
    if (typeof width !== 'number' || typeof height !== 'number') continue;
    boxes.push({ id: node.id, toLocal, width, height });
  }
  boxes.reverse();
  return (p) => {
    for (const b of boxes) {
      const [x, y] = transformPoint(b.toLocal, p.x, p.y);
      // A point snapped to the box's edge comes back a rounding error outside it.
      const e = 1e-9 * Math.max(b.width, b.height, 1);
      if (x >= -e && y >= -e && x <= b.width + e && y <= b.height + e) return b.id;
    }
    return null;
  };
}
