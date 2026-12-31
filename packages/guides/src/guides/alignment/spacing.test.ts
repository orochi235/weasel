import { describe, expect, it } from 'vitest';
import { equalGaps, matchSpacing, measureGapSpans, measureGaps, referenceGaps } from './spacing';
import type { SpacingEdge } from './types';
import type { FramedRect as Bounds } from '@weasel-js/geom';

const tol = (n: number) => ({ x: n, y: n });
const bx = (x: number, width: number, y = 0, height = 10): Bounds => ({ x, y, width, height });

describe('measureGaps', () => {
  it('measures the gap between two boxes that share a row', () => {
    expect(measureGaps([bx(0, 10), bx(30, 10)], 'x')).toEqual([
      { axis: 'x', min: 10, max: 30, at: 5 },
    ]);
  });

  it('places the marker in the middle of the two boxes’ shared cross range', () => {
    expect(measureGaps([bx(0, 10, 0, 20), bx(30, 10, 10, 40)], 'x')).toEqual([
      { axis: 'x', min: 10, max: 30, at: 15 },
    ]);
  });

  it('skips boxes that share no cross range', () => {
    expect(measureGaps([bx(0, 10, 0), bx(30, 10, 50)], 'x')).toEqual([]);
  });

  it('measures only to the nearest neighbor, so a box in between splits the gap', () => {
    const gaps = measureGaps([bx(0, 10), bx(60, 10), bx(20, 20)], 'x');
    expect(gaps.map((g) => [g.min, g.max])).toEqual([[10, 20], [40, 60]]);
  });

  it('measures a gap that only the box on its far side sees as its nearest, as in the mirror image', () => {
    // A's nearest to its right is B, in rows 0..20; C's nearest to its left is A, in rows 60..80.
    const a = bx(0, 10, 0, 100);
    const b = bx(30, 10, 0, 20);
    const c = bx(60, 10, 60, 20);
    expect(measureGaps([a, b, c], 'x').map((g) => [g.min, g.max, g.at])).toEqual([[10, 30, 10], [10, 60, 70]]);
    const flip = (r: Bounds): Bounds => ({ ...r, x: -(r.x + r.width) });
    expect(measureGaps([a, b, c].map(flip), 'x').map((g) => [g.min, g.max, g.at])).toEqual([[-60, -10, 70], [-30, -10, 10]]);
  });

  it('measures the y axis on columns', () => {
    const col = [{ x: 0, y: 0, width: 10, height: 10 }, { x: 0, y: 25, width: 10, height: 10 }];
    expect(measureGaps(col, 'y')).toEqual([{ axis: 'y', min: 10, max: 25, at: 5 }]);
  });
});

describe('matchSpacing', () => {
  // A..B is a 20 gap; C sits far right in the same row.
  const row = [bx(0, 10), bx(30, 10), bx(100, 10)];

  it('snaps a moved box so its gap to the left neighbor equals an existing gap', () => {
    const m = matchSpacing(bx(58, 10), row, tol(5));
    expect(m.dx).toBe(2); // B ends at 40; 40 + 20 = 60
    expect(m.dy).toBe(0);
    expect(m.gapsX).toEqual([
      { axis: 'x', min: 10, max: 30, at: 5 },
      { axis: 'x', min: 40, max: 60, at: 5 },
    ]);
    expect(m.gapsY).toEqual([]);
  });

  it('snaps to the right neighbor', () => {
    // C starts at 100; 100 - 20 - 10 = 70.
    const m = matchSpacing(bx(73, 10), row, tol(5));
    expect(m.dx).toBe(-3);
    expect(m.gapsX.map((g) => [g.min, g.max])).toEqual([[10, 30], [80, 100]]);
  });

  it('centers a box between two neighbors, so its two gaps are equal', () => {
    const m = matchSpacing(bx(28, 10), [bx(0, 10), bx(50, 10)], tol(5));
    expect(m.dx).toBe(-3);
    expect(m.gapsX.map((g) => [g.min, g.max])).toEqual([[10, 25], [35, 50]]);
  });

  it('ignores a reference gap the moved box now sits inside', () => {
    // M in the B..C gap: B..C (60) is no longer a gap, so 40 + 60 does not
    // pull M onto C.
    const m = matchSpacing(bx(98, 10, 20), [bx(0, 10, 20), bx(30, 10, 20), bx(100, 10, 20)], tol(5));
    expect(m.gapsX.every((g) => g.max - g.min !== 60)).toBe(true);
  });

  it('will not snap a box into overlap with its other neighbor', () => {
    // Left neighbor B ends at 40, so 40 + 20 = 60, but D starts at 65 and M is 10 wide.
    const m = matchSpacing(bx(58, 10), [bx(0, 10), bx(30, 10), bx(65, 10)], tol(3));
    expect(m.dx).toBe(0);
    expect(m.gapsX).toEqual([]);
  });

  it('misses when no placement is within tolerance', () => {
    const m = matchSpacing(bx(50, 10), row, tol(5));
    expect(m).toEqual({ dx: 0, dy: 0, gapsX: [], gapsY: [] });
  });

  it('ignores neighbors outside the moved box’s row', () => {
    const m = matchSpacing(bx(58, 10, 200), row, tol(5));
    expect(m.gapsX).toEqual([]);
  });

  it('snaps on y against a column', () => {
    const col = [{ x: 0, y: 0, width: 10, height: 10 }, { x: 0, y: 25, width: 10, height: 10 }];
    const m = matchSpacing({ x: 0, y: 52, width: 10, height: 10 }, col, tol(5));
    expect(m.dy).toBe(-2); // 35 + 15 = 50
    expect(m.gapsY.map((g) => [g.min, g.max])).toEqual([[10, 25], [35, 50]]);
  });

  it('draws the moved box’s marker at its snapped cross position', () => {
    // A..B is a 20 x-gap; D..E is a 15 y-gap above M. Both axes snap.
    const targets = [
      bx(0, 10, 0, 20), bx(30, 10, 0, 20),
      { x: 60, y: -40, width: 10, height: 10 }, { x: 60, y: -15, width: 10, height: 10 },
    ];
    const m = matchSpacing({ x: 58, y: 12, width: 10, height: 10 }, targets, tol(5));
    expect([m.dx, m.dy]).toEqual([2, -2]);
    // M ends at y 10..20; its shared range with B is 10..20, not the 12..20 it started with.
    expect(m.gapsX).toContainEqual({ axis: 'x', min: 40, max: 60, at: 15 });
  });

  it('resizes a moving max edge so its gap to the right neighbor equals an existing gap', () => {
    // M spans 50..77; its max edge moves. C at 100: 100 - 20 = 80.
    const m = matchSpacing(bx(50, 27), row, tol(5), { x: 'max', y: null });
    expect(m.dx).toBe(3);
    expect(m.gapsX.map((g) => [g.min, g.max])).toContainEqual([80, 100]);
  });

  it('resizes a moving min edge against the left neighbor', () => {
    // B ends at 40: 40 + 20 = 60. M spans 62..90.
    const m = matchSpacing(bx(62, 28), row, tol(5), { x: 'min', y: null });
    expect(m.dx).toBe(-2);
  });

  it('a resize can match the gap on its own fixed side', () => {
    // A 0..10, M 30..48 (gap 20 on its left); max edge heads for C at 70: 70 - 20 = 50.
    const m = matchSpacing(bx(30, 18), [bx(0, 10), bx(70, 10)], tol(5), { x: 'max', y: null });
    expect(m.dx).toBe(2);
    expect(m.gapsX.map((g) => [g.min, g.max])).toEqual([[10, 30], [50, 70]]);
  });

  it('a resize matches the gap to its fixed side\'s neighbor past a sibling it overlaps', () => {
    // b 100..200 overlaps C (80..120, lower half); its left neighbor is A, 50 away. D at 300: 300 - 50 = 250.
    const b = bx(100, 100, 0, 100);
    const targets = [bx(0, 50, 0, 30), bx(80, 40, 60, 40), bx(300, 50, 0, 100)];
    const m = matchSpacing(b, targets, tol(60), { x: 'max', y: null });
    expect(m.dx).toBe(50);
    expect(m.gapsX.map((g) => [g.min, g.max])).toEqual([[50, 100], [250, 300]]);
  });

  it('spaces a flat line in the row, the gap marker on its own height', () => {
    // A horizontal line at y = 5, between the row's boxes.
    const m = matchSpacing(bx(58, 10, 5, 0), row, tol(5));
    expect(m.dx).toBe(2);
    expect(m.gapsX).toEqual([
      { axis: 'x', min: 10, max: 30, at: 5 },
      { axis: 'x', min: 40, max: 60, at: 5 },
    ]);
  });

  it('still ignores boxes with extent that only touch the row', () => {
    const m = matchSpacing(bx(58, 10, 10, 10), row, tol(5));
    expect(m.dx).toBe(0);
    expect(m.gapsX).toEqual([]);
  });

  it('an axis given null does not snap', () => {
    const m = matchSpacing(bx(58, 10), row, tol(5), { x: null, y: null });
    expect(m.dx).toBe(0);
  });
});

describe('matchSpacing reference gaps where the box lands', () => {
  // A..B is a 20 gap whose strip is y 30..40. The box has a 20 gap to D on its left; the y snap to
  // Q (a 10 gap, as P..Q) carries it 6 down, into A..B's strip.
  const A = { x: 0, y: 0, width: 10, height: 40 };
  const B = { x: 30, y: 30, width: 10, height: 10 };
  const D = { x: -35, y: -20, width: 10, height: 60 };
  const Q = { x: -5, y: 41, width: 4, height: 10 };
  const P = { x: -5, y: 61, width: 4, height: 10 };
  const box = { x: -5, y: -10, width: 20, height: 35 };

  it('drops an x snap whose only equal gap is one the y snap carried the box into', () => {
    const m = matchSpacing(box, [A, B, D, Q, P], tol(8));
    expect(m.dy).toBe(6);
    expect(m.dx).toBe(0);
    expect(m.gapsX).toEqual([]);
  });
});

describe('who a box is spaced from', () => {
  // A 20 gap in a row of its own.
  const ref = [bx(0, 10, 200, 20), bx(30, 10, 200, 20)];
  const x = (edge: SpacingEdge) => ({ x: edge, y: null });

  it('a line in the row blocks a gap between lines', () => {
    expect(measureGaps([bx(0, 10, 5, 0), bx(5, 20, 5, 0), bx(30, 10, 5, 0)], 'x')).toEqual([{ axis: 'x', min: 25, max: 30, at: 5 }]);
  });

  it('a box touching another is its neighbor, and leaves it no gap, but a box past them whose nearest it is has one', () => {
    // B touches A in rows 0..8; C, in rows 12..20, has A for its nearest on the left, with nothing between.
    expect(measureGaps([bx(0, 10, 0, 20), bx(10, 10, 0, 8), bx(30, 10, 12, 8)], 'x')).toEqual([{ axis: 'x', min: 10, max: 30, at: 16 }]);
    expect(measureGaps([bx(0, 10, 0, 20), bx(10, 10, 0, 20), bx(30, 10, 12, 8)], 'x')).toEqual([{ axis: 'x', min: 20, max: 30, at: 16 }]);
  });

  it('a gap several pairs mark is occupied by a box in the widest pair\'s rows, whatever their order', () => {
    const wide = bx(0, 10, 0, 40);
    const narrow = bx(0, 10, 10, 20);
    const others = [bx(30, 10, 0, 40), bx(30, 10, 10, 20)];
    for (const pair of [[wide, narrow], [narrow, wide]]) {
      const targets = [...pair, ...others];
      const measured = measureGapSpans(targets, 'x');
      expect(measured.map((m) => m.gap)).toEqual([{ axis: 'x', min: 10, max: 30, at: 20 }]);
      expect(referenceGaps(bx(15, 10, 32, 6), measured)).toEqual([]);
    }
  });

  it('a moved box is spaced from a neighbor past a sibling it overlaps', () => {
    const m = matchSpacing(bx(102, 20, 0, 100), [bx(60, 20, 0, 30), bx(90, 15, 60, 30), ...ref], tol(5), x('both'));
    expect(m.dx).toBe(-2);
    expect(m.gapsX.map((g) => [g.min, g.max])).toEqual([[10, 30], [80, 100]]);
  });

  it('a resized edge is spaced from a sibling it starts past', () => {
    const m = matchSpacing(bx(0, 40), [bx(-20, 10), bx(19, 10)], tol(32), x('max'));
    expect(m.dx).toBe(-31);
    expect(m.gapsX.map((g) => [g.min, g.max])).toEqual([[-10, 0], [9, 19]]);
  });

  it('a resize does not snap for a gap on the side that stays put', () => {
    const blocked = [bx(0, 10, 0, 30), bx(100, 10, 60, 30), bx(50, 35, 60, 30), ...ref];
    expect(matchSpacing(bx(30, 48, 0, 100), blocked, tol(5), x('max'))).toEqual({ dx: 0, dy: 0, gapsX: [], gapsY: [] });
  });

  it('a gap edited after a match changes no later match', () => {
    const row = [bx(0, 10), bx(30, 10), bx(100, 10)];
    const first = matchSpacing(bx(58, 10), row, tol(5));
    first.gapsX[0]!.max = 25;
    expect(matchSpacing(bx(58, 10), row, tol(5)).dx).toBe(2);
  });
});

describe('neighbors tied within rounding', () => {
  const a = bx(0, 100, 0, 100);
  const b = bx(130, 50, 0, 40);
  const c = bx(130.00000000000003, 50, 60, 40);

  it('measures the gap to each', () => {
    expect(c.x).not.toBe(130);
    expect(measureGaps([a, b, c], 'x').map((g) => g.at)).toEqual([20, 80]);
  });

  it('counts the box\'s own gap to each', () => {
    const targets = [b, c, bx(0, 100, 300, 10), bx(130, 50, 300, 10)];
    expect(equalGaps(a, 'x', 'both', 30, targets, measureGapSpans(targets, 'x')).map((g) => g.at)).toEqual([20, 80, 305]);
  });

  it('does not count them as equal spacing with nothing else that size', () => {
    expect(equalGaps(a, 'x', 'both', 30, [b, c], [])).toEqual([]);
  });
});

describe('gaps in small units', () => {
  it('counts a gap 8% longer than the one snapped to as a different size', () => {
    // A 0.01 gap snapped to; 0.0108 is 8 px off at 10,000 px per unit.
    const s = (x: number, width: number, y = 0): Bounds => ({ x, y, width, height: 0.01 });
    const targets = [s(0, 0.01), s(0.02, 0.01), s(0, 0.01, 0.1), s(0.0208, 0.01, 0.1)];
    const m = matchSpacing(s(0.0402, 0.01), targets, tol(0.001), { x: 'both', y: null });
    expect(m.dx).toBeCloseTo(-0.0002, 12);
    expect(m.gapsX.map((g) => +(g.max - g.min).toFixed(6))).toEqual([0.01, 0.01]);
  });
});

describe('identical targets stacked in place', () => {
  const a = bx(0, 100);
  const b = bx(130, 50);
  const copy = { ...b };

  it('measure one gap, not one per copy', () => {
    expect(measureGaps([a, b, copy], 'x')).toHaveLength(1);
  });

  it('give the box one own gap, which spaces nothing equally', () => {
    expect(equalGaps(a, 'x', 'both', 30, [b, copy], [])).toEqual([]);
  });
});

describe('a box sitting on a target', () => {
  const targets = [bx(0, 10), bx(30, 10)];

  it('has that target\'s gap, which spaces nothing equally', () => {
    expect(equalGaps(bx(30, 10), 'x', 'both', 20, targets, measureGapSpans(targets, 'x'))).toEqual([]);
  });

  it('is not snapped onto it', () => {
    const m = matchSpacing(bx(32, 10), targets, tol(5));
    expect(m.dx).toBe(0);
    expect(m.gapsX).toEqual([]);
  });
});

describe('turned and flipped boxes count as the boxes they cover', () => {
  it('measures a flipped target from its drawn edges', () => {
    expect(measureGaps([{ x: 10, y: 0, width: -10, height: 10 }, bx(30, 10)], 'x')).toEqual([{ axis: 'x', min: 10, max: 30, at: 5 }]);
  });

  it('measures a turned target from its axis-aligned extent', () => {
    // 100 × 10 turned a quarter turn about its center (5, 50): it covers x 0..10, y 0..100.
    const [g, ...rest] = measureGaps([{ x: -45, y: 45, width: 100, height: 10, rotation: Math.PI / 2 }, bx(30, 10)], 'x');
    expect(rest).toEqual([]);
    expect(g!.min).toBeCloseTo(10, 9);
    expect(g!.max).toBe(30);
    expect(g!.at).toBeCloseTo(5, 9);
  });

  it('snaps a flipped moving box by the sides it covers', () => {
    // Covers 58..68, as bx(58, 10) does.
    const m = matchSpacing({ x: 68, y: 0, width: -10, height: 10 }, [bx(0, 10), bx(30, 10), bx(100, 10)], tol(5));
    expect(m.dx).toBe(2);
    expect(m.gapsX.map((g) => [g.min, g.max])).toEqual([[10, 30], [40, 60]]);
  });

  it('tells two turns of one target apart, though they share x, y, width and height', () => {
    // Unturned, T covers rows -10..0, which the row at 0..10 only touches; turned, it covers x 30..40, rows -20..10.
    const t = { x: 20, y: -10, width: 30, height: 10 };
    const moved = bx(58, 10);
    expect(matchSpacing(moved, [bx(0, 10), t], tol(5)).dx).toBe(0);
    const turned = matchSpacing(moved, [bx(0, 10), { ...t, rotation: Math.PI / 2 }], tol(5));
    expect(turned.dx).toBeCloseTo(2, 9);
    expect(turned.gapsX).toHaveLength(2);
  });
});

describe('snaps on both axes that do not stand together', () => {
  const pairs = [bx(400, 10, 400), bx(430, 10, 400), bx(300, 10, 300), bx(300, 10, 330)];

  it('drops one when the two together run the box into a target diagonal to it', () => {
    // x offers +4 (20 from L), y +4 (20 from T); at (4, 4) the box overlaps D, which it started clear of.
    const targets = [bx(-26, 10, 0), bx(0, 10, -26), bx(12, 10, 12), ...pairs];
    const m = matchSpacing(bx(0, 10, 0), targets, tol(5));
    expect([m.dx, m.dy]).toEqual([4, 0]);
    expect(m.gapsX.map((g) => [g.min, g.max])).toEqual([[-16, 4], [410, 430]]);
    expect(m.gapsY).toEqual([]);
  });

  it('keeps one when each undoes the other, though either alone holds', () => {
    // At (4, 4) the box shares neither L's rows nor T's columns.
    const targets = [bx(-26, 10, -8), bx(-8, 10, -26), ...pairs];
    const m = matchSpacing(bx(0, 10, 0), targets, tol(5));
    expect([m.dx, m.dy]).toEqual([4, 0]);
    expect(m.gapsX).toHaveLength(2);
    expect(m.gapsY).toEqual([]);
  });

  it('drops the one that lost its gap when only one did, though it is the nearer', () => {
    // x offers +2 (20 from L, rows -8..2), lost once y moves +4; T is wide, so y +4 keeps its gap at any x here.
    const targets = [bx(-28, 10, -8), bx(-20, 40, -26), ...pairs];
    const m = matchSpacing(bx(0, 10, 0), targets, tol(5));
    expect([m.dx, m.dy]).toEqual([0, 4]);
    expect(m.gapsX).toEqual([]);
    expect(m.gapsY).toHaveLength(2);
  });
});
