import { describe, expect, it } from 'vitest';
import type { Affine } from '../affine';
import type { AnchorSet } from './anchorEdits';
import {
  anchorSymmetries, anchorSymmetry, bendSegmentSymmetric, moveHandleSymmetric, moveHandlesSymmetric, translateAnchorsSymmetric,
  translateEachSymmetric,
} from './anchorSymmetry';

/** Reflection across the vertical line x = 50. */
const ACROSS_50: Affine = [-1, 0, 0, 1, 100, 0];

/** A closed curved shape symmetric about x = 50: a bottom point on the axis, a
 *  top point on the axis, and a lobe either side whose handles mirror. */
function lobes(): AnchorSet {
  return {
    anchors: [[
      { x: 50, y: 100, inHandle: { x: 70, y: 90 }, outHandle: { x: 30, y: 90 } },
      { x: 10, y: 40, inHandle: { x: 10, y: 70 }, outHandle: { x: 10, y: 20 } },
      { x: 50, y: 30 },
      { x: 90, y: 40, inHandle: { x: 90, y: 20 }, outHandle: { x: 90, y: 70 } },
    ]],
    closed: [true],
  };
}

describe('anchorSymmetry', () => {
  it('pairs each anchor with its mirror image, axis anchors with themselves', () => {
    expect(anchorSymmetry(lobes(), ACROSS_50)?.partners).toEqual([0, 3, 2, 1]);
  });

  it('answers null for a path that is not its own mirror image', () => {
    const set = lobes();
    set.anchors[0][3].x = 91;
    expect(anchorSymmetry(set, ACROSS_50)).toBeNull();
  });

  it('answers null when the anchors mirror but a handle does not', () => {
    const set = lobes();
    set.anchors[0][1].outHandle = { x: 15, y: 20 };
    expect(anchorSymmetry(set, ACROSS_50)).toBeNull();
  });

  it('answers null when a corner cut does not land on a matching one', () => {
    const square = (): AnchorSet => ({
      anchors: [[{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]],
      closed: [true],
    });
    const rounded = square();
    rounded.anchors[0][0].corner = { shape: 'round', radius: 10 };
    expect(anchorSymmetry(rounded, ACROSS_50)).toBeNull();
    rounded.anchors[0][1].corner = { shape: 'round', radius: 10 };
    expect(anchorSymmetry(rounded, ACROSS_50)?.partners).toEqual([1, 0, 3, 2]);
  });

  it('pairs within the tolerance it is given', () => {
    const set = lobes();
    set.anchors[0][3].x = 90.001;
    set.anchors[0][3].inHandle!.x = 90.001;
    set.anchors[0][3].outHandle!.x = 90.001;
    expect(anchorSymmetry(set, ACROSS_50)).toBeNull();
    expect(anchorSymmetry(set, ACROSS_50, 0.01)?.partners).toEqual([0, 3, 2, 1]);
  });

  it('answers null when the anchors mirror but the segments joining them do not', () => {
    // (0, 0) → (100, 0) → (50, 50): its mirror runs (100, 0) → (0, 0) → (50, 50).
    const set: AnchorSet = { anchors: [[{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 50 }]], closed: [false] };
    expect(anchorSymmetry(set, ACROSS_50)).toBeNull();
    set.closed[0] = true;
    expect(anchorSymmetry(set, ACROSS_50)?.partners).toEqual([1, 0, 2]);
  });

  it('pairs two mirrored subpaths that meet at a point on the axis', () => {
    const set: AnchorSet = {
      anchors: [[{ x: 40, y: 0 }, { x: 50, y: 0 }, { x: 40, y: 10 }], [{ x: 60, y: 0 }, { x: 50, y: 0 }, { x: 60, y: 10 }]],
      closed: [false, false],
    };
    expect(anchorSymmetry(set, ACROSS_50)?.partners).toEqual([3, 4, 5, 0, 1, 2]);
  });

  it('answers null at once when anchors sharing a place leave one subpath with nowhere to land', () => {
    const across0: Affine = [-1, 0, 0, 1, 0, 0];
    const dots = (...at: [number, number][]) => at.map(([x, y]) => [{ x, y }]);
    const triangle: AnchorSet = {
      anchors: [...dots(...Array.from({ length: 24 }, (): [number, number] => [0, 0])),
        [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }], ...dots([-1, 1], [-2, 1], [-1, 2])],
      closed: new Array<boolean>(28).fill(false),
    };
    expect(anchorSymmetry(triangle, across0)).toBeNull();
    const lines: AnchorSet = {
      anchors: [...Array.from({ length: 24 }, () => [{ x: 0, y: 0 }, { x: 0, y: 5 }]), [{ x: 1, y: 0 }, { x: 2, y: 0 }], ...dots([-1, 0], [-2, 0])],
      closed: new Array<boolean>(27).fill(false),
    };
    expect(anchorSymmetry(lines, across0)).toBeNull();
  });

  it('moves an earlier subpath to another partner when a later one can land only on its first', () => {
    // Mirrored across x = 0 within 0.7: the first lands on either other, the second on the first or itself, the third only on the first.
    const set: AnchorSet = { anchors: [[{ x: 0.8, y: 0 }], [{ x: -0.3, y: 0 }], [{ x: -1.2, y: 0 }]], closed: [false, false, false] };
    expect(anchorSymmetry(set, [-1, 0, 0, 1, 0, 0], 0.7)?.partners).toEqual([2, 1, 0]);
  });

  it('flips an anchor whose handles sit on it by which way its segments land', () => {
    const set: AnchorSet = {
      anchors: [[{ x: 40, y: 0 }, { x: 50, y: 0, inHandle: { x: 50, y: 0 }, outHandle: { x: 50, y: 0 } }, { x: 60, y: 0 }]],
      closed: [false],
    };
    const mirror = anchorSymmetry(set, ACROSS_50)!;
    expect(mirror.flips).toEqual([true, true, true]);
    moveHandleSymmetric(set, 1, 'out', 53, 2, true, [mirror]);
    expect(set.anchors[0][1]).toMatchObject({ inHandle: { x: 47, y: 2 }, outHandle: { x: 53, y: 2 } });
  });
});

describe('translateAnchorsSymmetric', () => {
  it('moves the partner by the mirrored delta, handles included', () => {
    const set = lobes();
    const mirror = anchorSymmetry(set, ACROSS_50)!;
    translateAnchorsSymmetric(set, [1], -5, 3, [mirror]);
    const [, left, , right] = set.anchors[0];
    expect(left).toMatchObject({ x: 5, y: 43 });
    expect(right).toMatchObject({ x: 95, y: 43 });
    expect(right.inHandle).toEqual({ x: 95, y: 23 });
    expect(anchorSymmetry(set, ACROSS_50)?.partners).toEqual([0, 3, 2, 1]);
  });

  it('holds an anchor its own partner to the axis', () => {
    const set = lobes();
    const mirror = anchorSymmetry(set, ACROSS_50)!;
    translateAnchorsSymmetric(set, [2], 8, -4, [mirror]);
    expect(set.anchors[0][2]).toMatchObject({ x: 50, y: 26 });
  });

  it('moves a selected pair as dragged, without mirroring either into the other', () => {
    const set = lobes();
    const mirror = anchorSymmetry(set, ACROSS_50)!;
    translateAnchorsSymmetric(set, [1, 3], 0, 10, [mirror]);
    expect(set.anchors[0][1]).toMatchObject({ x: 10, y: 50 });
    expect(set.anchors[0][3]).toMatchObject({ x: 90, y: 50 });
  });

  it('is a plain translate with no mirrors', () => {
    const set = lobes();
    translateAnchorsSymmetric(set, [1], 1, 1, []);
    expect(set.anchors[0][3]).toMatchObject({ x: 90, y: 40 });
  });
});

describe('moveHandleSymmetric', () => {
  it('moves the partner handle the mirror image of this one maps to', () => {
    const set = lobes();
    const mirror = anchorSymmetry(set, ACROSS_50)!;
    moveHandleSymmetric(set, 1, 'out', 0, 10, true, [mirror]);
    expect(set.anchors[0][1].outHandle).toEqual({ x: 0, y: 10 });
    expect(set.anchors[0][3].inHandle).toEqual({ x: 100, y: 10 });
    expect(anchorSymmetry(set, ACROSS_50)).not.toBeNull();
  });

  it('moves the opposite handle of an axis anchor', () => {
    const set = lobes();
    const mirror = anchorSymmetry(set, ACROSS_50)!;
    moveHandleSymmetric(set, 0, 'out', 20, 95, false, [mirror]);
    expect(set.anchors[0][0].outHandle).toEqual({ x: 20, y: 95 });
    expect(set.anchors[0][0].inHandle).toEqual({ x: 80, y: 95 });
  });
});

/** A rounded diamond about (50, 50), symmetric across both axes through it:
 *  every anchor sits on an axis and is smooth. */
function diamond(): AnchorSet {
  return {
    anchors: [[
      { x: 50, y: 10, inHandle: { x: 30, y: 10 }, outHandle: { x: 70, y: 10 } },
      { x: 90, y: 50, inHandle: { x: 90, y: 30 }, outHandle: { x: 90, y: 70 } },
      { x: 50, y: 90, inHandle: { x: 70, y: 90 }, outHandle: { x: 30, y: 90 } },
      { x: 10, y: 50, inHandle: { x: 10, y: 70 }, outHandle: { x: 10, y: 30 } },
    ]],
    closed: [true],
  };
}

const ACROSS_X50: Affine = [-1, 0, 0, 1, 100, 0];
const ACROSS_Y50: Affine = [1, 0, 0, -1, 0, 100];
const HALF_TURN_50: Affine = [-1, 0, 0, -1, 100, 100];

describe('both axes', () => {
  it('keeps every symmetry when a handle on an axis anchor is dragged', () => {
    const set = diamond();
    const group = [ACROSS_X50, ACROSS_Y50, HALF_TURN_50];
    const mirrors = group.map((m) => anchorSymmetry(set, m)!);
    moveHandleSymmetric(set, 0, 'out', 75, 20, false, mirrors);
    for (const m of group) expect(anchorSymmetry(set, m)).not.toBeNull();
  });
});

describe('bendSegmentSymmetric', () => {
  it('bends the mirrored arc of a two-anchor oval whose ends the mirror holds', () => {
    const oval: AnchorSet = {
      anchors: [[
        { x: -10, y: 0, inHandle: { x: -5, y: -6 }, outHandle: { x: -5, y: 6 } },
        { x: 10, y: 0, inHandle: { x: 5, y: 6 }, outHandle: { x: 5, y: -6 } },
      ]],
      closed: [true],
    };
    const acrossX: Affine = [1, 0, 0, -1, 0, 0];
    expect(bendSegmentSymmetric(oval, { sub: 0, segIdx: 0, t: 0.5 }, 0, 4, [anchorSymmetry(oval, acrossX)!])).toBe(true);
    const [left, right] = oval.anchors[0];
    expect(left.outHandle!.y).toBeGreaterThan(6);
    expect(left.inHandle!.y).toBeCloseTo(-left.outHandle!.y);
    expect(right.outHandle!.y).toBeCloseTo(-right.inHandle!.y);
  });

  /** A kite symmetric about x = 50: top and bottom on the axis, wings either side. */
  const kite = (): AnchorSet => ({
    anchors: [[{ x: 50, y: 0 }, { x: 80, y: 40 }, { x: 50, y: 100 }, { x: 20, y: 40 }]],
    closed: [true],
  });

  it('bends the mirrored segment to match', () => {
    const set = kite();
    const sym = anchorSymmetry(set, ACROSS_50)!;
    expect(bendSegmentSymmetric(set, { sub: 0, segIdx: 0, t: 0.5 }, 10, -10, [sym])).toBe(true);
    expect(anchorSymmetry(set, ACROSS_50, 1e-9)).not.toBeNull();
    const [top, wing, , other] = set.anchors[0];
    expect(top.outHandle).toBeDefined();
    expect(top.inHandle).toEqual({ x: 100 - top.outHandle!.x, y: top.outHandle!.y });
    expect(other.outHandle).toEqual({ x: 100 - wing.inHandle!.x, y: wing.inHandle!.y });
  });

  it('keeps a segment the mirror maps onto itself symmetric', () => {
    const set: AnchorSet = { anchors: [[{ x: 0, y: 0 }, { x: 100, y: 0 }]], closed: [false] };
    const sym = anchorSymmetry(set, ACROSS_50)!;
    bendSegmentSymmetric(set, { sub: 0, segIdx: 0, t: 0.3 }, 0, 30, [sym]);
    const [a, b] = set.anchors[0];
    expect(b.inHandle!.x).toBeCloseTo(100 - a.outHandle!.x, 9);
    expect(b.inHandle!.y).toBeCloseTo(a.outHandle!.y, 9);
  });
  it('answers false, as bendSegment does, for a grip on a subpath past the end', () => {
    const set = kite();
    const sym = anchorSymmetry(set, ACROSS_50)!;
    expect(bendSegmentSymmetric(set, { sub: 2, segIdx: 0, t: 0.5 }, 10, 0, [sym])).toBe(false);
    expect(bendSegmentSymmetric(set, { sub: 0, segIdx: 9, t: 0.5 }, 10, 0, [sym])).toBe(false);
  });
});

describe('several moves whose images land on one anchor', () => {
  const turn = (p: { x: number; y: number }, k: number) => {
    const [c, s] = [Math.cos((k * 2 * Math.PI) / 3), Math.sin((k * 2 * Math.PI) / 3)];
    return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
  };
  const rotation = (k: number): Affine => { const { x, y } = turn({ x: 1, y: 0 }, k); return [x, y, -y, x, 0, 0]; };
  /** Three curves, each a third of a turn from the last. */
  const triad = (): AnchorSet => ({
    anchors: [0, 1, 2].map((k) => [
      { ...turn({ x: 10, y: 0 }, k), outHandle: turn({ x: 14, y: 2 }, k) },
      { ...turn({ x: 20, y: 5 }, k), inHandle: turn({ x: 18, y: 1 }, k) },
    ]),
    closed: [false, false, false],
  });
  const meanTurned = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const p = turn(a, 2), q = turn(b, 1);
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  };

  it('sends an unselected handle to the mean of its images, whatever order the moves come in', () => {
    const [a, b] = [{ x: 15, y: 3 }, { x: -6, y: 15 }];
    for (const flip of [false, true]) {
      const set = triad();
      const moves = [{ flat: 0, side: 'out', ...a }, { flat: 2, side: 'out', ...b }] as const;
      expect(moveHandlesSymmetric(set, flip ? [moves[1], moves[0]] : moves, false, anchorSymmetries(set, [rotation(1), rotation(2)], 1e-6))).toBe(true);
      const want = meanTurned(a, b);
      expect(set.anchors[2][0].outHandle!.x).toBeCloseTo(want.x, 9);
      expect(set.anchors[2][0].outHandle!.y).toBeCloseTo(want.y, 9);
    }
  });

  it('moves an unselected anchor by the mean of its images, whatever order the deltas come in', () => {
    const [a, b] = [{ x: 1, y: 0 }, { x: 0, y: 3 }];
    for (const flip of [false, true]) {
      const set = triad();
      const deltas: [number, { x: number; y: number }][] = [[0, a], [2, b]];
      translateEachSymmetric(set, new Map(flip ? deltas.reverse() : deltas), anchorSymmetries(set, [rotation(1), rotation(2)], 1e-6));
      const was = turn({ x: 10, y: 0 }, 2), by = meanTurned(a, b);
      expect(set.anchors[2][0].x).toBeCloseTo(was.x + by.x, 9);
      expect(set.anchors[2][0].y).toBeCloseTo(was.y + by.y, 9);
    }
  });

  it('answers false for a handle the symmetry holds where it is', () => {
    const set: AnchorSet = { anchors: [[{ x: 0, y: 0, outHandle: { x: 3, y: 0 } }, { x: 10, y: 0, inHandle: { x: 7, y: 0 } }]], closed: [false] };
    const kept = set.anchors[0][0].outHandle;
    expect(moveHandlesSymmetric(set, [{ flat: 0, side: 'out', x: 3, y: 2 }], false, anchorSymmetries(set, [[1, 0, 0, -1, 0, 0]]))).toBe(false);
    expect(set.anchors[0][0].outHandle).toBe(kept);
  });
});
