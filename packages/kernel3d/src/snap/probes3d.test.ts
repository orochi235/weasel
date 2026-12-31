/** The box a 3D move snaps by: what draws of the subject, and finite whatever is unbounded in it. */
import { describe, expect, it } from 'vitest';
import { IDENTITY_POSE_COMPOSITION, createScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Aabb, Vec3 } from '@weasel-js/geom/3d';
import { axisHandles } from '../axisMove/handles';
import { createCamera } from '../orbit/camera';
import { pose3, type Pose3 } from '../projection/pose3';
import type { World3d } from '../world/world';
import { subjectOf } from './probes3d';

const UP: Vec3 = { x: 0, y: 1, z: 0 };
const INF = Infinity;
type Layer = 'solids' | 'off';

function build() {
  const scene = createScene<{ box?: Aabb }, Layer, Pose3>({
    composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }, { id: 'off' }],
  });
  scene.setLayerVisible('off', false);
  const viewport = () => ({ camera: createCamera({ distance: 12, pitch: 0.4, yaw: 0.3 }), width: 800, height: 600 });
  const world: World3d<{ box?: Aabb }, Layer> = {
    scene, viewport,
    bounds: ({ kind, data, pose: { position: p } }) => {
      if (kind === 'group') return null;
      const { min, max } = data.box ?? { min: { x: -0.5, y: -0.5, z: -0.5 }, max: { x: 0.5, y: 0.5, z: 0.5 } };
      return { min: { x: p.x + min.x, y: p.y + min.y, z: p.z + min.z }, max: { x: p.x + max.x, y: p.y + max.y, z: p.z + max.z } };
    },
  };
  const group = (more: object = {}) => scene.add({ kind: 'group', layer: 'solids', pose: pose3({ x: 0, y: 0, z: 0 }), data: {}, ...more });
  const mark = (x: number, more: object = {}, box?: Aabb): NodeId =>
    scene.add({ kind: 'mark', layer: 'solids', pose: pose3({ x, y: 0, z: 0 }), data: box ? { box } : {}, ...more });
  const boxOf = (...ids: NodeId[]) => subjectOf(world, ids, UP)!.box;
  return { world, viewport, group, mark, boxOf };
}

describe('subjectOf, over what does not draw', () => {
  it.each([['its own flag', { hidden: true }], ['its layer', { layer: 'off' }]])('leaves out a descendant hidden by %s', (_by, more) => {
    const { group, mark, boxOf } = build();
    const parent = group();
    mark(0, { parent });
    mark(20, { parent, ...more });
    expect([boxOf(parent).min.x, boxOf(parent).max.x]).toEqual([-0.5, 0.5]);
  });

  it('leaves out what a container consumes', () => {
    const { mark, boxOf } = build();
    const parent = mark(0, { consumesChildren: true });
    mark(20, { parent });
    expect(boxOf(parent).max.x).toBe(0.5);
  });

  it('measures by the lead where nothing draws', () => {
    const { mark, boxOf } = build();
    expect(boxOf(mark(3, { hidden: true }), mark(20, { hidden: true }))).toMatchObject({ min: { x: 2.5 }, max: { x: 3.5 } });
  });
});

describe('subjectOf, over unbounded boxes', () => {
  const floor: Aabb = { min: { x: -INF, y: -2, z: -INF }, max: { x: INF, y: -1, z: INF } };

  it('takes an axis from the members bounded along it', () => {
    const { mark, boxOf } = build();
    expect(boxOf(mark(3), mark(0, {}, floor))).toEqual({ min: { x: 2.5, y: -2, z: -0.5 }, max: { x: 3.5, y: 0.5, z: 0.5 } });
  });

  it('takes an axis nothing is bounded along from the lead\'s position, so a lone floor has its handles there', () => {
    const { world, viewport, mark, boxOf } = build();
    const id = mark(1, {}, floor);
    expect(boxOf(id)).toEqual({ min: { x: 1, y: -2, z: 0 }, max: { x: 1, y: -1, z: 0 } });
    expect(axisHandles(world, [id], viewport())).toHaveLength(3);
  });

  it('takes the finite end of a box unbounded on one side', () => {
    const { mark, boxOf } = build();
    const column: Aabb = { min: { x: -1, y: 0, z: -1 }, max: { x: 1, y: INF, z: 1 } };
    expect(boxOf(mark(0, {}, column))).toEqual({ min: { x: -1, y: 0, z: -1 }, max: { x: 1, y: 0, z: 1 } });
  });
});
