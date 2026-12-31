import { expect, it } from 'vitest';
import { HOME_VIEW } from '@weasel-js/core';
import { isSolidPaint } from '@weasel-js/paint';
import { pathContainsPoint } from '@weasel-js/geom';
import {
  intersectRayAabb, invert, normalize, quatFromAxisAngle, sub, transformPoint, type Ray, type Vec3,
} from '@weasel-js/geom/3d';
import {
  cameraEye, cameraViewProjection, createCamera, pose3, poseMatrix, projectPoint, rayThroughScreenPoint,
  type Camera3d, type Pose3,
} from '@weasel-js/kernel3d';
import { createRoomLayer } from './renderer';
import { ID, createRoom, type RoomData } from './roomScene';

const SIZE = { width: 832, height: 340 };
const BOXES = ['red', 'green', 'blue'] as const;
type Box = (typeof BOXES)[number];
type Shown = Box | 'floor';

/** Each node in one channel alone, and the floor in all three, so a face's color names its node however it is lit. */
const RGB: Record<Shown, RoomData['rgb']> = { red: [200, 0, 0], green: [0, 200, 0], blue: [0, 0, 200], floor: [100, 100, 100] };

/** Which node a `#rrggbb` fill is a shade of. */
function nodeOfColor(color: string): Shown | null {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) > 0);
  if (r && g && b) return 'floor';
  if (r && !g && !b) return 'red';
  if (g && !r && !b) return 'green';
  if (b && !r && !g) return 'blue';
  return null;
}

const vec = (v: number): Vec3 => ({ x: v, y: v, z: v });

/** Where a ray enters the unit cube `pose` carries, by the ray brought into the cube's own space: 0 when it starts
 *  inside. Unscaled, so its `t` is the world ray's. */
function entersPosed(ray: Ray, pose: Pose3): number | null {
  const inverse = invert(poseMatrix(pose));
  if (!inverse) return null;
  const origin = transformPoint(inverse, ray.origin);
  const ahead = transformPoint(inverse, {
    x: ray.origin.x + ray.direction.x, y: ray.origin.y + ray.direction.y, z: ray.origin.z + ray.direction.z,
  });
  return intersectRayAabb({ origin, direction: sub(ahead, origin) }, { min: vec(-0.5), max: vec(0.5) });
}

/** The room with each box at its pose, what its layer paints through `camera`, and what a ray meets first. */
function paint(poses: Record<Box, Pose3>, camera: Camera3d) {
  const scene = createRoom();
  const ids: Record<Shown, (typeof ID)[keyof typeof ID]> = { red: ID.red, green: ID.green, blue: ID.blue, floor: ID.floor };
  for (const name of [...BOXES, 'floor'] as const) {
    scene.update(ids[name], { data: { ...scene.get(ids[name])!.data, rgb: RGB[name] } });
  }
  for (const box of BOXES) scene.setPose(ids[box], poses[box]);
  const commands = createRoomLayer(scene, camera).draw(undefined, HOME_VIEW, { ...SIZE, dpr: 1 });
  const viewProjection = cameraViewProjection(camera, SIZE.width / SIZE.height);
  const all = { ...poses, floor: scene.get(ID.floor)!.pose };
  return {
    /** What shows at a point of the canvas: the last fill painted over it. */
    at: (p: { x: number; y: number }): Shown | null => {
      const top = commands.filter((c) => c.kind === 'path' && c.fill && pathContainsPoint(c.path, p.x, p.y)).at(-1);
      if (top?.kind !== 'path' || !top.fill || !isSolidPaint(top.fill.paint)) return null;
      return nodeOfColor(top.fill.paint.color);
    },
    /** What a ray through the point meets first, every node it meets in order, or `'tie'` where two meet it at once. */
    hits: (p: { x: number; y: number }): { first: Shown | null | 'tie'; behind: Shown[] } | null => {
      const ray = rayThroughScreenPoint(p, { x: 0, y: 0, ...SIZE }, viewProjection);
      if (!ray) return null;
      const length = Math.hypot(ray.direction.x, ray.direction.y, ray.direction.z);
      const met = (Object.keys(all) as Shown[])
        .flatMap((name) => {
          const t = entersPosed(ray, all[name]);
          return t === null ? [] : [{ name, t: t * length }];
        })
        .sort((a, b) => a.t - b.t);
      if (met.length > 1 && met[1]!.t - met[0]!.t < 1e-6) return { first: 'tie', behind: [] };
      return { first: met[0]?.name ?? null, behind: met.slice(1).map((m) => m.name) };
    },
  };
}

/** Repeatable numbers from 0 to 1. */
function numbers(seed: number): () => number {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

/** Random poses: turned about any axis, of unequal scale, and over, through, and under the floor, close enough
 *  together that they often cross. */
function randomPose(between: (a: number, b: number) => number): Pose3 {
  const axis = normalize({ x: between(-1, 1), y: between(-1, 1), z: between(-1, 1) });
  return pose3(
    { x: between(-2.5, 2.5), y: between(-1.2, 1.5), z: between(-2, 2) },
    { x: between(0.3, 2.5), y: between(0.3, 2.5), z: between(0.3, 2.5) },
    between(0, 1) < 0.25 ? undefined : quatFromAxisAngle(axis, between(0, Math.PI)),
  );
}

it('shows at every point whichever of the floor and the boxes a ray through it meets first', () => {
  const next = numbers(7);
  const between = (a: number, b: number) => a + next() * (b - a);
  const seen = { box: 0, floor: 0, sunk: 0, hidden: 0 };
  for (let round = 0; round < 120; round++) {
    const poses = { red: randomPose(between), green: randomPose(between), blue: randomPose(between) };
    const camera = createCamera({
      target: { x: between(-2, 2), y: between(-4, 2), z: between(-2, 2) },
      yaw: between(0, 6), pitch: between(0.05, 1.4), distance: between(6, 14),
    });
    const { at, hits } = paint(poses, camera);
    for (let i = 0; i < 40; i++) {
      const near = poses[BOXES[i % 3]!].position;
      const p = projectPoint({
        x: near.x + between(-1.5, 1.5), y: near.y + between(-1.5, 1.5), z: near.z + between(-1.5, 1.5),
      }, { camera, ...SIZE });
      const hit = p && hits(p);
      if (!p || !hit || hit.first === 'tie') continue;
      expect(at(p), `round ${round}, point ${i}`).toBe(hit.first);
      if (hit.first === 'floor') seen.floor++;
      else if (hit.first) seen.box++;
      if (hit.first === 'floor' && hit.behind.length > 0) seen.sunk++;
      if (hit.first !== 'floor' && hit.behind.some((b) => b !== 'floor')) seen.hidden++;
    }
  }
  // The scenes reached what they are for: boxes over the floor, sunk in it, and in front of one another.
  expect(Math.min(seen.box, seen.floor, seen.sunk, seen.hidden)).toBeGreaterThan(50);
});

it('shows the walls of a box the eye is inside, over everything outside it', () => {
  const next = numbers(11);
  const between = (a: number, b: number) => a + next() * (b - a);
  let checked = 0;
  for (let round = 0; round < 60; round++) {
    const camera = createCamera({
      target: { x: between(-2, 2), y: between(-1, 1), z: between(-2, 2) },
      yaw: between(0, 6), pitch: between(0.05, 1.4), distance: between(4, 8),
    });
    const eye = cameraEye(camera);
    const red = pose3(
      { x: eye.x + between(-0.3, 0.3), y: eye.y + between(-0.3, 0.3), z: eye.z + between(-0.3, 0.3) },
      { x: between(1.5, 3), y: between(1.5, 3), z: between(1.5, 3) },
      quatFromAxisAngle(normalize({ x: between(-1, 1), y: between(-1, 1), z: between(-1, 1) }), between(0, Math.PI)),
    );
    // The eye, and the near plane around it, well inside.
    const local = transformPoint(invert(poseMatrix(red))!, eye);
    const inside = (['x', 'y', 'z'] as const).every((a) => (0.5 - Math.abs(local[a])) * red.scale[a] > 0.2);
    if (!inside) continue;
    const { at, hits } = paint({ red, green: randomPose(between), blue: randomPose(between) }, camera);
    for (let i = 0; i < 30; i++) {
      const p = { x: between(0, SIZE.width), y: between(0, SIZE.height) };
      const hit = hits(p);
      if (!hit || hit.first === 'tie') continue;
      expect(at(p), `round ${round}, point ${i}`).toBe(hit.first);
      checked++;
    }
  }
  expect(checked).toBeGreaterThan(300);
});
