import { describe, expect, it, vi } from 'vitest';
import { combTeeth, curvatureComb } from '../paths/curvature';
import { bezierCubic } from './bezierCubic';
import { bezierQuadratic } from './bezierQuadratic';
import { spiro } from './spiro';
import * as solver from '../paths/spiro';
import { eulerAngleAt } from '../paths/eulerSpiral';
import { segmentAt, smoothInHandle, smoothOutHandle } from './anchorHandles';
import { curvatureSourceOf } from './curvatureSource';
import { nurbs } from './nurbs';
import type { SharedAnchor } from './types';

describe('curvatureSourceOf', () => {
  it('stands the same comb on a cubic representation as the path comb does', () => {
    const anchors: SharedAnchor[] = [
      { x: 0, y: 0, outHandle: { x: 30, y: -60 } },
      { x: 100, y: 0, inHandle: { x: 70, y: -20 } },
    ];
    const fromRep = combTeeth(curvatureSourceOf(bezierCubic, anchors), { scale: 500, samplesPerSegment: 7 });
    const [fromPath] = curvatureComb(
      { anchors: [anchors.map((a) => ({ ...a }))], closed: [false] },
      { scale: 500, samplesPerSegment: 7 },
    );
    fromRep.forEach((tooth, i) => {
      const want = fromPath.teeth[i];
      expect(tooth.x).toBeCloseTo(want.x, 4);
      expect(tooth.y).toBeCloseTo(want.y, 4);
      expect(tooth.tipX).toBeCloseTo(want.tipX, 2);
      expect(tooth.tipY).toBeCloseTo(want.tipY, 2);
    });
  });

  it('gives a straight NURBS teeth of no length', () => {
    const line: SharedAnchor[] = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }];
    for (const tooth of combTeeth(curvatureSourceOf(nurbs, line), { scale: 500, samplesPerSegment: 9 })) {
      expect(Math.hypot(tooth.tipX - tooth.x, tooth.tipY - tooth.y)).toBeCloseTo(0, 6);
    }
  });
});

it('uses the outgoing normal and curvature at a Bezier join', () => {
  const anchors: SharedAnchor[] = [
    { x: 0, y: 0 },
    { x: 10, y: 0, inHandle: { x: 7, y: 0 }, outHandle: { x: 10, y: 3 } },
    { x: 10, y: 10, inHandle: { x: 13, y: 7 } },
  ];
  const a = smoothOutHandle(anchors, 1), b = smoothInHandle(anchors, 1);
  for (const [rep, dx, dy] of [[bezierCubic, 0, 9], [bezierQuadratic, a.x + b.x - 20, a.y + b.y]] as const) {
    const tooth = combTeeth(curvatureSourceOf(rep, anchors), { scale: 1, samplesPerSegment: 3 })[1];
    expect(Math.abs(tooth.curvature)).toBeGreaterThan(0);
    expect((tooth.tipX - tooth.x) * dx + (tooth.tipY - tooth.y) * dy).toBeCloseTo(0, 12);
  }
});

it('prepares a Spiro comb with one contour solve and uses the outgoing tangent at a corner', () => {
  const anchors: SharedAnchor[] = [{ x: 0, y: 0 }, { x: 10, y: 0, spiroType: 'corner' }, { x: 10, y: 10 }, { x: 20, y: 10 }];
  const solve = vi.spyOn(solver, 'solveSpiro');
  try {
    const source = curvatureSourceOf(spiro, anchors);
    const teeth = combTeeth(source, { scale: 1, samplesPerSegment: 65 });
    expect(teeth).toHaveLength(65);
    expect(solve).toHaveBeenCalledTimes(1);
    const segment = solve.mock.results[0].value[1];
    const angle = eulerAngleAt(segment.spiral!, 0);
    const tangent = source.tangentAt(1 / 3);
    expect(tangent.x).toBeCloseTo(Math.cos(angle), 12);
    expect(tangent.y).toBeCloseTo(Math.sin(angle), 12);
  } finally {
    solve.mockRestore();
  }
});

it('reads positions and handles as they were when the source was prepared', () => {
  const anchors = [{ x: 0, y: 0, outHandle: { x: 2, y: 1 } }, { x: 10, y: 0 }];
  const source = curvatureSourceOf(bezierCubic, anchors);
  const point = source.pointAt(0.5);
  anchors[0].outHandle!.y = 100;
  anchors.pop();
  expect(source.pointAt(0.5)).toEqual(point);
});

it('starts the outgoing segment at every represented uniform join', () => {
  for (let segments = 2; segments <= 64; segments++) {
    for (let join = 1; join < segments; join++) {
      expect(segmentAt(segments, join / segments)).toEqual({ segIdx: join, localT: 0 });
    }
  }
});
