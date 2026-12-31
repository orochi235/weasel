/**
 * `captureBox` reads the frame a resize runs in the way the selection chrome
 * draws it: a lone target's from its descriptor, a shared box's as a plain
 * axis-aligned rect.
 */
import { describe, expect, it } from 'vitest';
import { NO_INK_EXTENTS } from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import type { PoseDescriptor } from '@weasel-js/core/engine';
import { captureBox, captureTargets } from './capture';

type Custom = { left: number; top: number; w: number; h: number; geometry: { angle: number } };
const A = 'a' as NodeId;
const B = 'b' as NodeId;
const BR = { x: 'min', y: 'min' } as const;

function startsOf(entries: [NodeId, unknown, Bounds][]) {
  return {
    startWorlds: new Map(entries.map(([id, pose]) => [id, pose])),
    leafBounds: entries.map(([, , b]) => b),
    drawnBounds: entries.map(([, , b]) => b),
    leafExtents: entries.map(() => NO_INK_EXTENTS),
    inkedBounds: entries.map(([, , b]) => b),
  };
}

describe('captureBox', () => {
  it('reads no rotation off the shared box of several custom poses', () => {
    const custom: PoseDescriptor<Custom> = {
      getBounds: (p) => ({ x: p.left, y: p.top, width: p.w, height: p.h }),
      getRotation: (p) => p.geometry.angle,
      remapBounds: (p) => p,
      fromBounds: (_b, t) => t,
    };
    const a: Custom = { left: 0, top: 0, w: 10, h: 10, geometry: { angle: 0 } };
    const b: Custom = { left: 20, top: 0, w: 10, h: 10, geometry: { angle: 0 } };
    const starts = startsOf([[A, a, custom.getBounds(a)], [B, b, custom.getBounds(b)]]);
    const g = custom as PoseDescriptor<unknown>;
    const { box } = captureBox(starts, [A, B], false, BR, g, () => g);
    expect(box.rotation).toBe(0);
    expect(box.bounds).toEqual({ x: 0, y: 0, width: 30, height: 10 });
  });

  it("takes a lone target's rotation and transform from the bounds its descriptor returns", () => {
    const transform = [1, 0, 0.5, 1] as const;
    const turned: PoseDescriptor<Bounds> = {
      getBounds: (p) => ({ x: p.x, y: p.y, width: p.width, height: p.height, rotation: Math.PI / 2, transform }),
      remapBounds: (_p, _s, d) => d,
      fromBounds: (b) => b,
    };
    const pose: Bounds = { x: 0, y: 0, width: 40, height: 10 };
    const starts = startsOf([[A, pose, turned.getBounds(pose)]]);
    const g = turned as PoseDescriptor<unknown>;
    const { box } = captureBox(starts, [A], false, BR, g, () => g);
    expect(box.rotation).toBeCloseTo(Math.PI / 2);
    expect(box.transform).toEqual(transform);
  });
});

it('gives resize expansion a mutable copy of the selection', () => {
  const ids = Object.freeze([B, A]);
  const scene = { get: () => undefined } as unknown as Parameters<typeof captureTargets>[0];
  captureTargets(scene, ids, (expanded) => {
    expect(expanded.sort()).toEqual([A, B]);
    return [];
  });
  expect(ids).toEqual([B, A]);
});
