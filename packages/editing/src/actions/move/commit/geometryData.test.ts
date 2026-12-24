import { describe, expect, it } from 'vitest';
import type { Op, RectPose } from '@weasel-js/core';
import { createScene, type GeometryProjection, type PoseDescriptor } from '@weasel-js/core/engine';
import { invert, multiply, poseFrameOf, transformPoint, type Affine, type PoseLinear } from '@weasel-js/geom';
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
