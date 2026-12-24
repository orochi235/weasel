import { expect, it } from 'vitest';
import { HOME_VIEW, isSolidPaint, pathContainsPoint } from '@weasel-js/core';
import { distance, intersectRayAabb, type Vec3 } from '@weasel-js/geom/3d';
import {
  aabbOfPose, cameraEye, cameraViewProjection, createCamera, pose3, projectPoint, rayThroughScreenPoint, type Camera3d,
  type Pose3,
} from '@weasel-js/kernel3d';
import { createRoomLayer, faceColor } from './renderer';
import { ID, createRoom } from './roomScene';

const SIZE = { width: 832, height: 340 };
const AXES: Vec3[] = [1, -1].flatMap((s) => [{ x: s, y: 0, z: 0 }, { x: 0, y: s, z: 0 }, { x: 0, y: 0, z: s }]);

/** The room with Red alone on the floor, at `pose`, and what its layer paints through `camera`. */
function paint(pose: Pose3, camera: Camera3d) {
  const scene = createRoom();
  scene.removeMany([ID.blue, ID.green]);
  scene.setPose(ID.red, pose);
  const commands = createRoomLayer(scene, camera).draw(undefined, HOME_VIEW, { ...SIZE, dpr: 1 });
  const { rgb } = scene.get(ID.red)!.data;
  const reds = new Set(AXES.map((axis) => faceColor(rgb, axis)));
  /** What shows at a point of the canvas: the last fill painted over it. */
  const at = (p: { x: number; y: number }): 'red' | 'floor' | null => {
    const top = commands.filter((c) => c.kind === 'path' && c.fill && pathContainsPoint(c.path, p.x, p.y)).at(-1);
    if (top?.kind !== 'path' || !top.fill || !isSolidPaint(top.fill.paint)) return null;
    return reds.has(top.fill.paint.color) ? 'red' : 'floor';
  };
  return { at, floor: aabbOfPose(scene.get(ID.floor)!.pose), red: aabbOfPose(pose) };
}

/** Repeatable numbers from 0 to 1. */
function numbers(seed: number): () => number {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

it('shows at every point whichever of the floor and a box a ray through it meets first', () => {
  const next = numbers(7);
  const between = (a: number, b: number) => a + next() * (b - a);
  const seen = { red: 0, floor: 0, sunk: 0 };
  for (let round = 0; round < 150; round++) {
    // Over, through, and under the floor, and out past its edges.
    const pose = pose3({ x: between(-5, 5), y: between(-1.5, 1.5), z: between(-4, 4) });
    const camera = createCamera({
      target: { x: between(-2, 2), y: between(-4, 2), z: between(-2, 2) },
      yaw: between(0, 6), pitch: between(0.05, 1.4), distance: between(6, 14),
    });
    const { at, floor, red } = paint(pose, camera);
    const eye = cameraEye(camera);
    if (distance(eye, pose.position) < 2) continue;
    for (let i = 0; i < 40; i++) {
      const p = projectPoint({
        x: pose.position.x + between(-1, 1), y: pose.position.y + between(-1, 1), z: pose.position.z + between(-1, 1),
      }, { camera, ...SIZE });
      if (!p) continue;
      const ray = rayThroughScreenPoint(p, { x: 0, y: 0, ...SIZE }, cameraViewProjection(camera, SIZE.width / SIZE.height))!;
      const toRed = intersectRayAabb(ray, red);
      const toFloor = intersectRayAabb(ray, floor);
      const first = toRed === null ? (toFloor === null ? null : 'floor') : toFloor === null || toRed < toFloor ? 'red' : 'floor';
      expect(at(p), `round ${round}, point ${i}`).toBe(first);
      if (first) seen[first]++;
      if (first === 'floor' && toRed !== null) seen.sunk++;
    }
  }
  // The scenes reached what they are for.
  expect(Math.min(seen.red, seen.floor, seen.sunk)).toBeGreaterThan(50);
});
