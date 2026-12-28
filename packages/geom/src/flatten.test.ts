/**
 * Tests for the Bezier flattening kernels. Pure recursive subdividers; we
 * verify (1) emitted polyline endpoints, (2) tolerance behavior — tighter
 * tolerance produces more vertices, (3) degeneracies (collinear control
 * points exit at the base case in one shot), (4) the arc-length variants
 * accumulate cumulative distance correctly.
 */
import { describe, it, expect } from 'vitest';
import {
  flattenCubic,
  flattenQuadratic,
  flattenCubicWithArcLen,
  flattenQuadraticWithArcLen,
  DEFAULT_FLATTEN_TOLERANCE,
  type SymmetricMap2,
} from './flatten';
import { cubicEvalAt, quadraticEvalAt } from './curve';
import { pointSegmentDistance } from './points2';

const TIGHT = 0.01;
const LOOSE = 5.0;

describe('flattenCubic', () => {
  it('emits at least the endpoint at the end of the polyline', () => {
    const out: number[] = [];
    flattenCubic(0, 0, 1, 1, 2, 1, 3, 0, DEFAULT_FLATTEN_TOLERANCE, out);
    // Last emitted vertex must be the curve endpoint (3, 0).
    expect(out[out.length - 2]).toBe(3);
    expect(out[out.length - 1]).toBe(0);
  });

  it('does NOT emit the start point — caller already has it', () => {
    const out: number[] = [];
    flattenCubic(0, 0, 1, 1, 2, 1, 3, 0, DEFAULT_FLATTEN_TOLERANCE, out);
    // First emitted vertex must not be (0, 0).
    expect([out[0], out[1]]).not.toEqual([0, 0]);
  });

  it('collinear cubic exits at the base case (single segment)', () => {
    // P0..P3 all on the line y=0. Both control distances to chord = 0.
    const out: number[] = [];
    flattenCubic(0, 0, 1, 0, 2, 0, 3, 0, DEFAULT_FLATTEN_TOLERANCE, out);
    expect(out).toEqual([3, 0]);
  });

  it('tighter tolerance emits more vertices', () => {
    const tight: number[] = [];
    const loose: number[] = [];
    flattenCubic(0, 0, 0, 10, 10, 10, 10, 0, TIGHT, tight);
    flattenCubic(0, 0, 0, 10, 10, 10, 10, 0, LOOSE, loose);
    expect(tight.length).toBeGreaterThan(loose.length);
  });

  it('zero-length chord with off-line controls still flattens (no divide-by-zero)', () => {
    // P0 == P3, controls off the line. distPointToLine's len2==0 branch
    // returns the raw distance — recursion must still terminate.
    const out: number[] = [];
    flattenCubic(5, 5, 6, 6, 4, 4, 5, 5, DEFAULT_FLATTEN_TOLERANCE, out);
    expect(out.length).toBeGreaterThan(0);
    expect(out[out.length - 2]).toBe(5);
    expect(out[out.length - 1]).toBe(5);
  });

  it('emits 8 vertices for an ordinary curve at tolerance 0.5', () => {
    const out: number[] = [];
    flattenCubic(0, 0, 0, 10, 10, 10, 10, 0, 0.5, out);
    expect(out.length).toBe(16);
  });

  // The closing curve of a shape whose thick stroke showed facets at this
  // bend: its second control point sits on its end, and the distance test
  // alone stepped round the bend 43° at a time.
  const bend = (offset: number) => {
    const out = [330.058868, 433.518829];
    flattenCubicWithArcLen(
      330.058868, 433.518829, 229.857391, 287.381653, 288.02124, 332.57312, 288.02124, 332.57312,
      0.5, out, [], offset,
    );
    let worst = 0;
    for (let i = 2; i + 2 < out.length; i += 2) {
      const a = Math.atan2(out[i + 1] - out[i - 1], out[i] - out[i - 2]);
      const b = Math.atan2(out[i + 3] - out[i + 1], out[i + 2] - out[i]);
      worst = Math.max(worst, Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))));
    }
    return worst * 180 / Math.PI;
  };

  it('turns less at each vertex the farther out the edges it keeps in tolerance', () => {
    expect(bend(0)).toBeGreaterThan(40);
    expect(bend(6)).toBeLessThan(bend(0));
    expect(bend(20)).toBeLessThan(bend(6));
    expect(bend(100)).toBeLessThanOrEqual(10);
  });

  it('adds no vertices where edges that far out are already in tolerance', () => {
    const plain: number[] = [];
    const edged: number[] = [];
    flattenCubicWithArcLen(0, 0, 1, 0.3, 2, 0.3, 3, 0, 0.5, plain, []);
    flattenCubicWithArcLen(0, 0, 1, 0.3, 2, 0.3, 3, 0, 0.5, edged, [], 1);
    expect(edged).toEqual(plain);
  });
});

describe('flattenQuadratic', () => {
  it('emits the endpoint last and not the start', () => {
    const out: number[] = [];
    flattenQuadratic(0, 0, 5, 5, 10, 0, DEFAULT_FLATTEN_TOLERANCE, out);
    expect(out[out.length - 2]).toBe(10);
    expect(out[out.length - 1]).toBe(0);
    expect([out[0], out[1]]).not.toEqual([0, 0]);
  });

  it('collinear quadratic = single segment', () => {
    const out: number[] = [];
    flattenQuadratic(0, 0, 5, 0, 10, 0, DEFAULT_FLATTEN_TOLERANCE, out);
    expect(out).toEqual([10, 0]);
  });

  it('tighter tolerance subdivides more', () => {
    const tight: number[] = [];
    const loose: number[] = [];
    flattenQuadratic(0, 0, 5, 10, 10, 0, TIGHT, tight);
    flattenQuadratic(0, 0, 5, 10, 10, 0, LOOSE, loose);
    expect(tight.length).toBeGreaterThan(loose.length);
  });
});

describe('flattenCubicWithArcLen', () => {
  it('arcOut and out have the same number of vertices', () => {
    const out: number[] = [];
    const arc: number[] = [];
    flattenCubicWithArcLen(0, 0, 0, 10, 10, 10, 10, 0, DEFAULT_FLATTEN_TOLERANCE, out, arc);
    expect(arc.length).toBe(out.length / 2);
  });

  it('arc values are cumulative (monotonically non-decreasing)', () => {
    const out: number[] = [];
    const arc: number[] = [];
    flattenCubicWithArcLen(0, 0, 0, 10, 10, 10, 10, 0, DEFAULT_FLATTEN_TOLERANCE, out, arc);
    for (let i = 1; i < arc.length; i++) {
      expect(arc[i]).toBeGreaterThanOrEqual(arc[i - 1]);
    }
  });

  it('returns the final accumulated arc length, equal to the last arc entry', () => {
    const out: number[] = [];
    const arc: number[] = [];
    const total = flattenCubicWithArcLen(0, 0, 0, 10, 10, 10, 10, 0, DEFAULT_FLATTEN_TOLERANCE, out, arc);
    expect(total).toBe(arc[arc.length - 1]);
  });

  it('collinear cubic arc length matches chord length', () => {
    // 0..3 on y=0: arc = 3.
    const out: number[] = [];
    const arc: number[] = [];
    const total = flattenCubicWithArcLen(0, 0, 1, 0, 2, 0, 3, 0, DEFAULT_FLATTEN_TOLERANCE, out, arc);
    expect(total).toBeCloseTo(3, 5);
  });
});

describe('flattenQuadraticWithArcLen', () => {
  it('arcOut and out have the same number of vertices', () => {
    const out: number[] = [];
    const arc: number[] = [];
    flattenQuadraticWithArcLen(0, 0, 5, 10, 10, 0, DEFAULT_FLATTEN_TOLERANCE, out, arc);
    expect(arc.length).toBe(out.length / 2);
  });

  it('returned total matches the last arc entry', () => {
    const out: number[] = [];
    const arc: number[] = [];
    const total = flattenQuadraticWithArcLen(0, 0, 5, 10, 10, 0, DEFAULT_FLATTEN_TOLERANCE, out, arc);
    expect(total).toBe(arc[arc.length - 1]);
  });

  it('arc values monotonically non-decreasing', () => {
    const out: number[] = [];
    const arc: number[] = [];
    flattenQuadraticWithArcLen(0, 0, 5, 10, 10, 0, DEFAULT_FLATTEN_TOLERANCE, out, arc);
    for (let i = 1; i < arc.length; i++) {
      expect(arc[i]).toBeGreaterThanOrEqual(arc[i - 1]);
    }
  });
});

// --- degenerate inputs must terminate ---

describe('flatten guards', () => {
  const CTRL = [0, 0, 0, 100, 100, 100, 100, 0] as const;

  it('flattenCubic terminates on a negative tolerance without exploding', () => {
    const out: number[] = [];
    expect(() => flattenCubic(...CTRL, -1, out)).not.toThrow();
    expect(out.length).toBeGreaterThan(0);
    expect(out.length).toBeLessThan(100000);
  });

  it('flattenCubic terminates on a zero tolerance without exploding', () => {
    const out: number[] = [];
    expect(() => flattenCubic(...CTRL, 0, out)).not.toThrow();
    expect(out.length).toBeLessThan(100000);
  });

  it('flattenQuadratic terminates on a negative tolerance without exploding', () => {
    const out: number[] = [];
    expect(() => flattenQuadratic(0, 0, 50, 100, 100, 0, -1, out)).not.toThrow();
    expect(out.length).toBeLessThan(100000);
  });
});

describe('the arc-length flatteners appending after another segment', () => {
  it('measure from the segment start, not from where out ends', () => {
    const out = [100, 0];
    const arc: number[] = [];
    const cubic = flattenCubicWithArcLen(0, 50, 1, 50, 2, 50, 3, 50, DEFAULT_FLATTEN_TOLERANCE, out, arc);
    expect(cubic).toBeCloseTo(3, 9);
    out.push(100, 0);
    arc.length = 0;
    const quad = flattenQuadraticWithArcLen(0, 50, 2, 50, 4, 50, DEFAULT_FLATTEN_TOLERANCE, out, arc);
    expect(quad).toBeCloseTo(4, 9);
  });
});

it('subdivides a stroke offset whose endpoint tangent is far from its chord', () => {
  const out: number[] = [];
  flattenQuadraticWithArcLen(0, 0, 1, 1, 100, 0, 20, out, [], 100);
  expect(out.length).toBeGreaterThan(2);
});

describe('edges offset from a flattened curve', () => {
  /** The farthest a point `side` out from the quadratic lies from the emitted edge that far out. */
  const stray = (q: readonly number[], tolerance: number, side: number): number => {
    const out = [q[0], q[1]];
    flattenQuadraticWithArcLen(q[0], q[1], q[2], q[3], q[4], q[5], tolerance, out, [], side);
    const edge: number[] = [];
    for (let i = 0; i + 3 < out.length; i += 2) {
      const dx = out[i + 2] - out[i], dy = out[i + 3] - out[i + 1], l = Math.hypot(dx, dy);
      const nx = (-dy / l) * side, ny = (dx / l) * side;
      edge.push(out[i] + nx, out[i + 1] + ny, out[i + 2] + nx, out[i + 3] + ny);
    }
    let worst = 0;
    for (let s = 0; s <= 1000; s++) {
      const t = s / 1000;
      const [x, y] = quadraticEvalAt(q[0], q[1], q[2], q[3], q[4], q[5], t);
      const dx = (1 - t) * (q[2] - q[0]) + t * (q[4] - q[2]), dy = (1 - t) * (q[3] - q[1]) + t * (q[5] - q[3]);
      const l = Math.hypot(dx, dy);
      const px = x - (dy / l) * side, py = y + (dx / l) * side;
      let best = Infinity;
      for (let i = 0; i + 3 < edge.length; i += 2) {
        best = Math.min(best, pointSegmentDistance(px, py, edge[i], edge[i + 1], edge[i + 2], edge[i + 3]));
      }
      worst = Math.max(worst, best);
    }
    return worst;
  };

  it('stay within the tolerance at the open ends, on either side', () => {
    for (const q of [[0, 0, 50, 0.5, 100, 0], [0, 0, 80, 60, 100, 0], [0, 0, 5, -40, 100, 0]]) {
      for (const side of [100, -100, 6]) expect(stray(q, 0.6, side)).toBeLessThanOrEqual(0.6);
    }
  });

  it('split no finer between the ends than the error across the chords asks', () => {
    const out: number[] = [];
    flattenQuadraticWithArcLen(0, 0, 50, 40, 100, 0, 0.5, out, [], 100);
    expect(out.length / 2).toBeLessThan(40);
  });
});

function offsetVector(dx: number, dy: number, offset: number, { p, q, r }: SymmetricMap2): [number, number] {
  const x = p * dx + q * dy, y = q * dx + r * dy;
  const scale = offset / (Math.hypot(x, y) * (p * r - q * q));
  return [(-r * y - q * x) * scale, (p * x + q * y) * scale];
}

function offsetStray(controls: readonly number[], side: number, space: SymmetricMap2): number {
  const [ax, ay, bx, by, cx, cy, dx, dy] = controls;
  const cubic = controls.length === 8;
  const out = [ax, ay];
  if (cubic) flattenCubicWithArcLen(ax, ay, bx, by, cx, cy, dx, dy, 0.5, out, [], side, true, true, space);
  else flattenQuadraticWithArcLen(ax, ay, bx, by, cx, cy, 0.5, out, [], side, true, true, space);
  const edges: [number, number, number, number][] = [];
  for (let i = 0; i + 3 < out.length; i += 2) {
    const [nx, ny] = offsetVector(out[i + 2] - out[i], out[i + 3] - out[i + 1], side, space);
    edges.push([out[i] + nx, out[i + 1] + ny, out[i + 2] + nx, out[i + 3] + ny]);
  }
  let worst = 0;
  for (let i = 0; i <= 400; i++) {
    const t = i / 400, u = 1 - t;
    const [x, y] = cubic ? cubicEvalAt(ax, ay, bx, by, cx, cy, dx, dy, t) : quadraticEvalAt(ax, ay, bx, by, cx, cy, t);
    const tx = cubic ? u * u * (bx - ax) + 2 * u * t * (cx - bx) + t * t * (dx - cx) : u * (bx - ax) + t * (cx - bx);
    const ty = cubic ? u * u * (by - ay) + 2 * u * t * (cy - by) + t * t * (dy - cy) : u * (by - ay) + t * (cy - by);
    const [nx, ny] = offsetVector(tx, ty, side, space);
    worst = Math.max(worst, Math.min(...edges.map((edge) => pointSegmentDistance(x + nx, y + ny, ...edge))));
  }
  return worst;
}

it('checks projected offset extremes between the control legs', () => {
  const k = Math.sqrt(17.21) / 1.721;
  const stretch = { p: 0.11 * k, q: 0.4 * k, r: 17.1 * k };
  const controls = [0, 0, -0.1, 0.08 / 17, 10, 0];
  for (const side of [-10, 10]) expect(offsetStray(controls, side, stretch)).toBeLessThanOrEqual(0.5);
});

it('holds the offset tolerance for quadratic and cubic curves under different stretches', () => {
  let seed = 2400;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (let i = 0; i < 20; i++) {
    const space = { p: 0.8 + random(), q: random() - 0.5, r: 0.8 + random() };
    const q = [0, 0, 7 + random() * 6, (random() - 0.5) * 3, 20, 0];
    const c = [0, 0, 5, (random() - 0.5) * 3, 15, (random() - 0.5) * 3, 20, 0];
    for (const side of [-3, 3]) {
      expect(offsetStray(q, side, space)).toBeLessThanOrEqual(0.5);
      expect(offsetStray(c, side, space)).toBeLessThanOrEqual(0.5);
    }
  }
});
