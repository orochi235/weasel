import { describe, expect, it } from 'vitest';
import type { Op, RectPose } from '@weasel-js/core';
import { createScene, type GeometryProjection, type PoseDescriptor } from '@weasel-js/core/engine';
import { landingDataOps } from './geometryData';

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
