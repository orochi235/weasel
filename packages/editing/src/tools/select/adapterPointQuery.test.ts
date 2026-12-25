/**
 * The bare adapter's box test agrees with the silhouette test it guards: over scaled, mirrored, rotated and zoomed
 * poses, the query hits exactly where `shapeCoversPoint` does, so the box never turns away a point the ink holds.
 */
import { describe, expect, it } from 'vitest';
import { solid } from '@weasel-js/paint';
import { asNodeId, shapeCoversPoint } from '@weasel-js/core';
import { AUTO_POSE_DESCRIPTOR, type SceneNode } from '@weasel-js/core/engine';
import { meanScale, poseFrameOf, transformPoint, type Scale2 } from '@weasel-js/geom';
import { adapterPointQuery } from './adapterPointQuery';

type Pose = { x: number; y: number; width: number; height: number; rotation?: number; transform?: [number, number, number, number] };

/** A small seeded generator, so a failure names a case that reruns. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const node = (pose: Pose, data: object, kind = 'mark') =>
  ({ id: asNodeId('n'), kind, layer: 'main', pose, data }) as unknown as SceneNode<unknown, string, Pose>;

const hits = (n: SceneNode<unknown, string, Pose>, x: number, y: number, t: number, s: Scale2 | undefined, precise: boolean) =>
  adapterPointQuery<Pose>(AUTO_POSE_DESCRIPTOR as never, precise)(x, y, t, s).hits(n as never, n.pose, null, undefined, undefined);

describe('adapterPointQuery', () => {
  it('hits where the silhouette test does, over random scaled, mirrored, rotated and zoomed poses', () => {
    const r = rng(1725);
    const between = (lo: number, hi: number) => lo + (hi - lo) * r();
    const misses: string[] = [];
    for (let i = 0; i < 400; i++) {
      const pose: Pose = {
        x: between(-200, 200), y: between(-200, 200),
        width: between(10, 120) * (r() < 0.3 ? -1 : 1), height: between(10, 120) * (r() < 0.3 ? -1 : 1),
        ...(r() < 0.6 ? { rotation: between(-Math.PI, Math.PI) } : {}),
        ...(r() < 0.5 ? { transform: [between(0.3, 2), between(-0.4, 0.4), between(-0.4, 0.4), between(0.3, 2)] as Pose['transform'] } : {}),
      };
      const width = r() < 0.5 ? between(0.5, 8) : { px: between(1, 6) };
      const filled = r() < 0.5;
      const n = node(pose, { shape: 'rect', stroke: { paint: solid('#000'), width }, ...(filled ? { fill: { paint: solid('#f00') } } : { fill: null }) });
      const zoom = between(0.2, 4);
      const s: Scale2 = { x: zoom, y: zoom * (r() < 0.3 ? between(0.5, 2) : 1) };
      const t = r() < 0.5 ? 0 : between(0.5, 6);
      const frame = poseFrameOf(pose);
      for (let j = 0; j < 20; j++) {
        // A point near the box's outline, carried into world, and nudged a little.
        const lx = pose.x + pose.width * (r() < 0.5 ? Math.round(r()) : r());
        const ly = pose.y + pose.height * (r() < 0.5 ? Math.round(r()) : r());
        const [wx, wy] = frame ? transformPoint(frame, lx, ly) : [lx, ly];
        const x = wx + between(-12, 12), y = wy + between(-12, 12);
        const want = shapeCoversPoint(n as never, pose, x, y, { tolerance: t, scale: meanScale(s) });
        const got = hits(n, x, y, t, s, true);
        if (got !== want) misses.push(`case ${i}.${j}: got ${got}, ink says ${want}`);
      }
    }
    expect(misses).toEqual([]);
  });

  it('keeps its world slop around a shape its pose scales down', () => {
    // Scaled by 0.5 about its center: the rect draws over x 25..75.
    const n = node({ x: 0, y: 0, width: 100, height: 100, transform: [0.5, 0, 0, 0.5] }, { shape: 'rect', stroke: { paint: solid('#000'), width: 1 }, fill: null });
    expect(hits(n, 78, 50, 4, undefined, true)).toBe(true);
    expect(hits(n, 81, 50, 4, undefined, true)).toBe(false);
  });

  it('hits a stroke drawn at a screen width while zoomed out', () => {
    const n = node({ x: 0, y: 0, width: 100, height: 20 }, { shape: 'rect', stroke: { paint: solid('#000'), width: { px: 4 } }, fill: null });
    // At 0.25, one screen pixel is four world units: 4 above the top edge is inside the 2px half-width.
    expect(hits(n, 50, -4, 0, { x: 0.25, y: 0.25 }, true)).toBe(true);
    expect(hits(n, 50, -12, 0, { x: 0.25, y: 0.25 }, true)).toBe(false);
  });

  it('hits a rect whose pose is mirrored', () => {
    const n = node({ x: 100, y: 0, width: -100, height: 50 }, {});
    expect(hits(n, 50, 25, 0, undefined, false)).toBe(true);
    expect(hits(n, 150, 25, 0, undefined, false)).toBe(false);
  });

  it("hits a group where its pose's frame draws it, not where its unturned box sits", () => {
    // 200 × 20 turned 90° about its center (100, 10): it covers x 90..110, y -90..110.
    const g = node({ x: 0, y: 0, width: 200, height: 20, rotation: Math.PI / 2 }, {}, 'group');
    expect(hits(g, 100, 80, 0, undefined, false)).toBe(true);
    expect(hits(g, 10, 10, 0, undefined, false)).toBe(false);
  });
});
