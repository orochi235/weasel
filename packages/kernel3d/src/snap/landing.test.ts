/** A landing stays where the gesture's input lets it go, and agrees with the screen point the session reports. */
import { describe, expect, it } from 'vitest';
import { IDENTITY_POSE_COMPOSITION, createScene, type NodeId, type SnapSource } from '@weasel-js/core';
import { add, dot, normalize, sub, type Vec3 } from '@weasel-js/geom/3d';
import { createCamera } from '../camera';
import { createSnap3dDep, screenBoxOf } from '../deps';
import { groundAxes } from '../ground';
import { pose3, type Pose3 } from '../pose3';
import { castOntoPlane, projectPoint, type Viewport3d } from '../project';
import type { World3d } from '../world';
import { landing3dOf, landingOf } from './landing';
import { tuple } from './plane';

const O: Vec3 = { x: 0, y: 0, z: 0 };
const acrossX = [[0, 1, 0], [0, 0, 1]];

describe('landingOf', () => {
  const up = normalize({ x: 1, y: 1, z: 0 });
  const { u, v } = groundAxes(up).dirs;
  const input = { at: [0, 0, 0], dirs: [tuple(u), tuple(v)] };
  const probes = [{ id: 'p', at: O }];

  it('keeps a move on its tilted level plane when a target pins one axis', () => {
    // On the plane x + y = 0, held to a plane at x = 0.5 it met to within the resolver's tolerance.
    const delta = { x: 0.4999995, y: -0.4999995, z: 1 };
    const { to } = landingOf(O, delta, input, probes, [{ probe: 'p', locus: { at: [0.5, 0, 0], dirs: acrossX } }]);
    expect(to.x).toBe(0.5);
    expect(dot(up, to)).toBeCloseTo(0, 14);
    expect(to.z).toBe(1);
  });

  it('takes the coordinates of a target that pins every axis, to within the tolerance it was met by', () => {
    const at = { x: 0.5, y: -0.4999995, z: 0 };
    const { to } = landingOf(O, { x: 0.49999975, y: -0.49999975, z: 0 }, input, probes, [{ probe: 'p', locus: { at: tuple(at), dirs: [] } }]);
    expect(to).toEqual(at);
  });

  it('keeps a move held to a slanted line on it when a target pins one axis', () => {
    const line = { at: [0, 0, 0], dirs: [[Math.SQRT1_2, 0, Math.SQRT1_2]] };
    const { to } = landingOf(O, { x: 0.4999995, y: 0, z: 0.4999995 }, line, probes, [{ probe: 'p', locus: { at: [0.5, 0, 0], dirs: acrossX } }]);
    expect(to.x).toBe(0.5);
    expect(to.y).toBe(0);
    expect(to.z).toBeCloseTo(0.5, 12);
  });
});

describe('a move held to an angle step about an origin off its anchor', () => {
  const vp: Viewport3d = { camera: createCamera({ distance: 14, pitch: 0.6, yaw: 0.3 }), width: 800, height: 600 };
  const scene = createScene<object, 'solids', Pose3>({
    composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'solids' }],
    initial: [{ kind: 'mark', layer: 'solids', pose: pose3({ x: 0, y: 0.5, z: 0 }), data: {} }],
  });
  const world: World3d<object, 'solids'> = { scene, viewport: () => vp };
  const id = [...scene.renderOrder()][0] as NodeId;
  const atX: SnapSource<Vec3> = {
    id: 'at-x', roles: ['geometry'],
    *collect(q) {
      for (const p of q.probes) {
        if (p.id === 'center') yield { probe: p.id, locus: { at: { x: 3.02, y: 0, z: 0 }, dirs: [{ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }] } };
      }
    },
  };

  it.each([['snapped', false, 3.02], ['suspended', true, 3]] as const)('lands on the line through that origin, %s', (_name, suspend, x) => {
    const box = screenBoxOf(world, id, vp)!;
    const press = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const anchor = castOntoPlane(vp, press, { x: 0, y: 1, z: 0 }, 0.5)!;
    const origin = projectPoint(add(anchor, { x: 0, y: 0, z: 2 }), vp)!;
    const pointer = projectPoint(add(anchor, { x: 3, y: 0, z: 2.1 }), vp)!;
    const out = createSnap3dDep(world, { sources: [atX] })
      .begin({ gesture: 'move', ids: [id], press, origin, constrain: { step: Math.PI / 2 } })
      .at(pointer, { suspend, constrain: true });
    expect(out.held).toBe(!suspend);
    const { from, to } = landing3dOf(out.landing)!;
    // Suspended, the move lands where it would with nothing to snap to (session3d.test.ts).
    const free = createSnap3dDep(world, { sources: [] })
      .begin({ gesture: 'move', ids: [id], press, origin, constrain: { step: Math.PI / 2 } })
      .at(pointer, { suspend: false, constrain: true });
    expect(to.x).toBeCloseTo(suspend ? landing3dOf(free.landing)!.to.x : x, 9);
    expect(to.y).toBe(0.5);
    expect(to.z).toBeCloseTo(2, 9);
    const drawn = projectPoint(add(anchor, sub(to, from)), vp)!;
    expect(out.point.x).toBeCloseTo(drawn.x, 6);
    expect(out.point.y).toBeCloseTo(drawn.y, 6);
  });
});
