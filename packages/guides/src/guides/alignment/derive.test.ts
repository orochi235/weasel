import { describe, expect, it } from 'vitest';
import { deriveAlignmentGuides } from './derive';
import type { PoseDescriptor } from '@weasel-js/core';

/** A pose that is neither a rect nor a Path, readable only through its descriptor. */
interface CirclePose { cx: number; cy: number; r: number }
const circle = (cx: number, cy: number, r: number): CirclePose => ({ cx, cy, r });
const CIRCLE_POSE_DESCRIPTOR: PoseDescriptor<CirclePose> = {
  getBounds: (p) => ({ x: p.cx - p.r, y: p.cy - p.r, width: 2 * p.r, height: 2 * p.r }),
  remapBounds: (p) => p,
  translate: (p, dx, dy) => ({ cx: p.cx + dx, cy: p.cy + dy, r: p.r }),
  fromBounds: (b) => ({ cx: b.x + b.width / 2, cy: b.y + b.height / 2, r: Math.min(b.width, b.height) / 2 }),
  supportsRotation: () => false,
};

const box = { x: 10, y: 20, width: 100, height: 40 }; // L=10 cx=60 R=110 / T=20 cy=40 B=60

describe('deriveAlignmentGuides', () => {
  it('emits 3 x-guides and 3 y-guides for one target', () => {
    const g = deriveAlignmentGuides([box]);
    const xs = g.filter((q) => q.axis === 'x').map((q) => q.offset).sort((a, b) => a - b);
    const ys = g.filter((q) => q.axis === 'y').map((q) => q.offset).sort((a, b) => a - b);
    expect(xs).toEqual([10, 60, 110]);
    expect(ys).toEqual([20, 40, 60]);
  });

  it('edges:false drops the 4 edge guides, keeps the 2 centers', () => {
    const g = deriveAlignmentGuides([box], { edges: false });
    expect(g.filter((q) => q.axis === 'x').map((q) => q.offset)).toEqual([60]);
    expect(g.filter((q) => q.axis === 'y').map((q) => q.offset)).toEqual([40]);
  });

  it('centers:false drops the 2 center guides, keeps the 4 edges', () => {
    const g = deriveAlignmentGuides([box], { centers: false });
    expect(g.filter((q) => q.axis === 'x').map((q) => q.offset).sort((a, b) => a - b)).toEqual([10, 110]);
    expect(g.filter((q) => q.axis === 'y').map((q) => q.offset).sort((a, b) => a - b)).toEqual([20, 60]);
  });

  it('includes the page box edges + center', () => {
    const g = deriveAlignmentGuides([], { page: { x: 0, y: 0, width: 200, height: 200 } });
    const xs = g.filter((q) => q.axis === 'x').map((q) => q.offset).sort((a, b) => a - b);
    expect(xs).toEqual([0, 100, 200]);
  });

  it('dedups overlapping offsets to a single candidate', () => {
    // two boxes sharing left edge x=10
    const g = deriveAlignmentGuides([box, { x: 10, y: 300, width: 50, height: 50 }]);
    const leftTens = g.filter((q) => q.axis === 'x' && Math.abs(q.offset - 10) < 1e-6);
    expect(leftTens.length).toBe(1);
  });

  it('merges offsets equal up to float noise, and no others, whatever the scale', () => {
    // 0.1 + 0.2 is 0.30000000000000004: the same line as 0.3.
    const g = deriveAlignmentGuides([{ x: 0.1 + 0.2, y: 0, width: 1, height: 1 }, { x: 0.3, y: 5, width: 1, height: 1 }], { centers: false });
    const lefts = g.filter((q) => q.axis === 'x' && q.offset < 1);
    expect(lefts).toHaveLength(1);
    expect(lefts[0]!.span).toEqual({ min: 0, max: 6 });
    // In small units, edges 0.0008 apart are 8 px apart at 10,000 px per unit: two lines, each spanning its own box.
    const small = deriveAlignmentGuides([{ x: 0.01, y: 0, width: 0.1, height: 0.1 }, { x: 0.0108, y: 0.2, width: 0.1, height: 0.1 }], { centers: false })
      .filter((q) => q.axis === 'x' && q.offset < 0.05);
    expect(small.map((q) => [q.offset, q.span])).toEqual([[0.01, { min: 0, max: 0.1 }], [0.0108, { min: 0.2, max: 0.30000000000000004 }]]);
    // Far from the origin, noise in a sum still merges.
    expect(deriveAlignmentGuides([{ x: 1e9 + 0.1, y: 0, width: 1, height: 1 }, { x: 1e9 - 0.9 + 1, y: 5, width: 1, height: 1 }], { centers: false, edges: true })
      .filter((q) => q.axis === 'x' && q.offset < 1e9 + 0.5)).toHaveLength(1);
  });

  it('a rotated target advertises its ink edges, not its stored box', () => {
    // 40x10 turned a quarter turn about its centre (60, 5): ink x 55..65.
    const g = deriveAlignmentGuides([{ x: 40, y: 0, width: 40, height: 10, rotation: Math.PI / 2 }]);
    const xs = g.filter((q) => q.axis === 'x').map((q) => q.offset).sort((a, b) => a - b);
    expect(xs).toEqual([55, 60, 65]);
  });

  it('each guide spans its box on the other axis', () => {
    const g = deriveAlignmentGuides([box]);
    expect(g.find((q) => q.axis === 'x' && q.offset === 10)!.span).toEqual({ min: 20, max: 60 });
    expect(g.find((q) => q.axis === 'y' && q.offset === 40)!.span).toEqual({ min: 10, max: 110 });
  });

  it('a guide shared by several boxes spans all of them', () => {
    const g = deriveAlignmentGuides([box, { x: 10, y: 300, width: 50, height: 50 }]);
    expect(g.find((q) => q.axis === 'x' && q.offset === 10)!.span).toEqual({ min: 20, max: 350 });
  });

  it('ids are stable and offset-derived', () => {
    const g = deriveAlignmentGuides([box]);
    const left = g.find((q) => q.axis === 'x' && q.offset === 10)!;
    expect(left.id).toBe('align:x:10.000');
  });

  it('gives two guides that round to one name different ids', () => {
    // 0.0009, 0.0011 and 0.0012 all round to 0.001.
    const g = deriveAlignmentGuides(
      [{ x: 0.0009, y: 0, width: 10, height: 10 }, { x: 0.0011, y: 0, width: 10, height: 10 }, { x: 0.0012, y: 0, width: 10, height: 10 }],
      { centers: false },
    );
    expect(g.filter((q) => q.axis === 'x' && q.offset < 1)).toHaveLength(3);
    expect(new Set(g.map((q) => q.id)).size).toBe(g.length);
  });

  it('derives guides from circles through a descriptor', () => {
    const guides = deriveAlignmentGuides([circle(10, 10, 5)], {
      poseDescriptor: CIRCLE_POSE_DESCRIPTOR,
      centers: false,
    });
    expect(guides.map((g) => `${g.axis}:${g.offset}`).sort()).toEqual(['x:15', 'x:5', 'y:15', 'y:5']);
  });
});

describe('deriveAlignmentGuides with a page of negative size', () => {
  it('reads the page as the box it covers, so its span merges with a sibling\'s', () => {
    const g = deriveAlignmentGuides([{ x: 0, y: 40, width: 10, height: 20 }], { page: { x: 0, y: 100, width: 200, height: -100 }, centers: false });
    expect(g.find((q) => q.axis === 'x' && q.offset === 0)!.span).toEqual({ min: 0, max: 100 });
    expect(g.filter((q) => q.axis === 'y').map((q) => q.offset).sort((a, b) => a - b)).toEqual([0, 40, 60, 100]);
  });
});
