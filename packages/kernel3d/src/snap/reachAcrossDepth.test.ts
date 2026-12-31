/** A target far along the view but near on screen snaps: reach is measured on screen, however far apart the two lie. */
import { describe, expect, it } from 'vitest';
import { IDENTITY_POSE_COMPOSITION, createScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Vec3 } from '@weasel-js/geom/3d';
import { createCamera } from '../orbit/camera';
import { createSnap3dDep, screenBoxOf } from '../world/deps';
import { pose3, type Pose3 } from '../projection/pose3';
import { projectPoint, type Viewport3d } from '../projection/project';
import type { World3d } from '../world/world';
import { landing3dOf } from './landing';
import { alignPlaneSource, boxSnapSource } from './sources';

type W = World3d<object, 'solids'>;
const FREE = { suspend: false, constrain: false };

/** A camera looking almost level over the ground, from +z. */
const LOW: Viewport3d = { camera: createCamera({ distance: 30, pitch: 0.05 }), width: 800, height: 600 };

function worldOf(...positions: readonly Vec3[]): { world: W; ids: NodeId[] } {
  const scene = createScene<object, 'solids', Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'solids' }],
    initial: positions.map((p) => ({ kind: 'mark' as const, layer: 'solids' as const, pose: pose3(p), data: {} })),
  });
  return { world: { scene, viewport: () => LOW }, ids: [...scene.renderOrder()] };
}

function pixels(a: Vec3, b: Vec3): number {
  const [p, q] = [projectPoint(a, LOW)!, projectPoint(b, LOW)!];
  return Math.hypot(p.x - q.x, p.y - q.y);
}

/** What a pointer over the ground at `at` snaps to. */
function pointAt(world: W, at: Vec3) {
  const press = projectPoint(at, LOW)!;
  return createSnap3dDep(world, { sources: [boxSnapSource(world)] }).begin({ gesture: 'point', press }).at(press, FREE);
}

describe('snapping to a target at another depth', () => {
  const corner: Vec3 = { x: 0.5, y: 0, z: 0.5 };

  it.each([['nearer than', 1], ['past', -1]] as const)('lands a pointer a world unit %s a ground corner on it', (_where, dz) => {
    // The box's one corner on the ground at x = 0.5 with nothing of it deeper or nearer along that line.
    const { world } = worldOf({ x: dz > 0 ? 0 : 1, y: 0.5, z: dz > 0 ? 0 : 1 });
    const probe = { ...corner, z: corner.z + dz };
    expect(pixels(probe, corner)).toBeLessThan(3);
    const out = pointAt(world, probe);
    expect(out.held).toBe(true);
    const { to } = landing3dOf(out.landing)!;
    expect(to.x).toBeCloseTo(corner.x, 6);
    expect(to.z).toBeCloseTo(corner.z, 6);
  });

  it('leaves a pointer alone whose corner is as far off across the view', () => {
    const { world } = worldOf({ x: 0, y: 0.5, z: 0 });
    const probe = { ...corner, x: corner.x + 1 };
    expect(pixels(probe, corner)).toBeGreaterThan(20);
    expect(pointAt(world, probe).held).toBe(false);
  });

  it('lines a moved box up with planes a world unit and more deeper', () => {
    // The moved box's far side is at z = -0.5 and the other's near side at -1.5.
    const { world, ids } = worldOf({ x: 0, y: 0.5, z: 0 }, { x: 6, y: 0.5, z: -2 });
    const box = screenBoxOf(world, ids[0]!, LOW)!;
    const press = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const out = createSnap3dDep(world, { sources: [alignPlaneSource(world)] })
      .begin({ gesture: 'move', ids: [ids[0]!], press }).at(press, FREE);
    expect(out.held).toBe(true);
    const { from, to } = landing3dOf(out.landing)!;
    // Its near side, at z = 0.5, on the other's near side: the top corner there is closest to eye level, so of all the
    // pairs it moves least on screen.
    expect(to.z - from.z).toBeCloseTo(-2, 6);
  });
});
