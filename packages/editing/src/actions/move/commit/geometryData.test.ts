import { describe, expect, it } from 'vitest';
import { defaultCommitAdapter, type RectPose } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import * as coreOps from '@weasel-js/core/ops';
import { createScene, PATH_GEOMETRY_PROJECTION, type GeometryProjection, type PoseDescriptor } from '@weasel-js/core/engine';
import { boundsOfPath, invert, multiply, poseFrameOf, rectPath, transformPoint, type Affine, type Path, type PoseLinear } from '@weasel-js/geom';
import { landingAffine, landingDataOps } from './geometryData';

const rect: PoseDescriptor<RectPose> = {
  getBounds: (p) => p,
  remapBounds: (p) => p,
  fromBounds: (b) => b,
};

describe('landingDataOps', () => {
  it('scales the data geometry of a node a drop resizes in place', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const projection: GeometryProjection = { transform: (_node, m) => ({ m: [...m] }) };
    const session = { scene, descriptorOf: () => rect, geometryProjection: projection } as unknown as Parameters<typeof landingDataOps>[0];
    const ops: Op[] = [{ name: 'transform', args: { id: a, to: { x: -5, y: -5, width: 20, height: 20 } } } as unknown as Op];
    const [op] = landingDataOps(session, ops, 'Move');
    expect((op?.args as { to: { m: number[] } }).to.m).toEqual([2, 0, 0, 2, -5, -5]);
  });
});

describe('landingDataOps for a batch that writes data itself', () => {
  const moved = { x: 5, y: 0, width: 10, height: 10 };
  const path = rectPath(0, 0, 10, 10);
  /** The data a node ends with once a batch writing `datas` in turn moves it 5 to the right. */
  function landedWith(datas: (from: { path: Path; label: string }) => object[]) {
    const scene = createScene<{ path: Path; label: string }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', data: { path, label: 'a' }, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const from = scene.get(id)!.data;
    const ops: Op[] = [coreOps.setPose({ id, from: scene.get(id)!.pose, to: moved }), ...datas(from).map((to) => coreOps.setData({ id, from, to }))];
    const session = { scene, descriptorOf: () => rect, geometryProjection: PATH_GEOMETRY_PROJECTION } as unknown as Parameters<typeof landingDataOps>[0];
    scene.applyBatch([...ops, ...landingDataOps(session, ops, 'Move')], 'Move', defaultCommitAdapter(scene as never));
    const data = scene.get(id)!.data;
    return { x: boundsOfPath(data.path).x, label: data.label };
  }

  it('moves the path of a node whose label alone it wrote, keeping the label', () => {
    expect(landedWith((from) => [{ ...from, label: 'b' }])).toEqual({ x: 5, label: 'b' });
  });

  it('leaves a path it wrote itself', () => {
    expect(landedWith((from) => [{ ...from, path: rectPath(70, 0, 10, 10) }])).toEqual({ x: 70, label: 'a' });
  });

  it('moves the path once when a label edit built from the old data follows the translated one', () => {
    expect(landedWith((from) => [{ ...from, path: rectPath(5, 0, 10, 10) }, { ...from, label: 'b' }])).toEqual({ x: 5, label: 'b' });
  });
});

describe('landingAffine', () => {
  const box = { x: 10, y: 20, width: 40, height: 20 };
  const map = (from: object, to: object) => landingAffine(rect as PoseDescriptor<unknown>, from, to);

  it.each<[string, object, object]>([
    ['a centered shear', box, { ...box, transform: [1, 0, 0.5, 1] as PoseLinear }],
    ['a reflection', box, { ...box, transform: [-1, 0, 0, 1] as PoseLinear }],
    ['a turned shear undone elsewhere', { ...box, rotation: 0.4, transform: [1, 0, 0.5, 1] as PoseLinear }, { ...box, x: 90, rotation: -1 }],
  ])('carries a point the way the pose is drawn, for %s', (_name, from, to) => {
    const frame = (p: object): Affine => poseFrameOf(p) ?? [1, 0, 0, 1, 0, 0];
    const slide: Affine = [1, 0, 0, 1, (to as RectPose).x - (from as RectPose).x, 0];
    const drawn = multiply(multiply(frame(to), slide), invert(frame(from))!);
    const [got, want] = [map(from, to)!, drawn].map((m) => transformPoint(m, 13, 37));
    expect(got![0]).toBeCloseTo(want![0], 9);
    expect(got![1]).toBeCloseTo(want![1], 9);
  });

  it('has no map from a pose that draws flat', () => {
    expect(map({ ...box, transform: [1, 0, 0, 0] as PoseLinear }, { ...box, x: 0, rotation: 1 })).toBeNull();
  });
});
