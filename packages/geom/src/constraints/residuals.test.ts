import { describe, expect, it } from 'vitest';
import type { ConstraintProjections } from './projection';
import { frameAt, residualRows, writeResiduals, type ResidualSpace } from './residuals';
import type { PathConstraint } from './types';

/** Four anchors, then each anchor's in and out handle offsets. */
const spaceOf = (angle: number, maps?: ConstraintProjections): ResidualSpace => ({ frame: frameAt(angle), count: 4, maps });

/** Central differences of `c`'s residual rows over every coordinate of `x`. */
/** The slot of an `onPath` constraint's parameter: just past the anchors and handles. */
const PARAM = 24;

function numeric(c: PathConstraint, x: Float64Array, angle: number, maps?: ConstraintProjections): number[][] {
  const rows = residualRows(c);
  const space = spaceOf(angle, maps);
  const out = Array.from({ length: rows }, () => new Array<number>(x.length).fill(0));
  const plus = new Float64Array(rows);
  const minus = new Float64Array(rows);
  for (let v = 0; v < x.length; v++) {
    const keep = x[v];
    x[v] = keep + 1e-6;
    writeResiduals(c, x, space, plus, 0, undefined, PARAM);
    x[v] = keep - 1e-6;
    writeResiduals(c, x, space, minus, 0, undefined, PARAM);
    x[v] = keep;
    for (let k = 0; k < rows; k++) out[k][v] = (plus[k] - minus[k]) / 2e-6;
  }
  return out;
}

function analytic(c: PathConstraint, x: Float64Array, angle: number, maps?: ConstraintProjections): number[][] {
  const out = Array.from({ length: residualRows(c) }, () => new Array<number>(x.length).fill(0));
  writeResiduals(c, x, spaceOf(angle, maps), new Float64Array(out.length), 0, (row, v, d) => {
    out[row][v] += d;
  }, PARAM);
  return out;
}

const KINDS: PathConstraint[] = [
  { kind: 'horizontal', segment: [0, 1] },
  { kind: 'vertical', segment: [1, 2] },
  { kind: 'length', segment: [0, 2], length: 40 },
  { kind: 'coincident', anchors: [3, 1] },
  { kind: 'equalLength', segments: [[0, 1], [2, 3]] },
  { kind: 'parallel', segments: [[0, 1], [2, 3]] },
  { kind: 'perpendicular', segments: [[0, 1], [1, 2]] },
  { kind: 'tangent', anchor: 2 },
  { kind: 'onPath', anchor: 3, segment: [1, 2] },
  { kind: 'onPath', anchor: 1, segment: [1, 2] },
];

describe('writeResiduals derivatives', () => {
  const x = Float64Array.from([
    3, -2, 97, 11, 40, 63, -18, 75,
    -20, 4, 30, 2, -11, 5, 9, 7, -25, -9, 31, 14, 6, -3, 4, 18,
    0.37,
  ]);
  for (const c of KINDS) {
    it(`match central differences for ${c.kind}`, () => {
      const want = numeric(c, x, 0.3);
      const got = analytic(c, x, 0.3);
      got.forEach((row, k) => row.forEach((d, v) => expect(d).toBeCloseTo(want[k][v], 5)));
    });
  }
});

describe('writeResiduals through a view', () => {
  const x = Float64Array.from([
    3, -2, 97, 11, 40, 63, -18, 75,
    -20, 4, 30, 2, -11, 5, 9, 7, -25, -9, 31, 14, 6, -3, 4, 18,
    0.37,
  ]);
  const uniform = { scale: { x: 4, y: 4 }, offset: { x: 7, y: -3 } };
  const stretched = { scale: { x: 1, y: 3 }, offset: { x: 0, y: 5 } };
  for (const [name, map] of [['uniform', uniform], ['non-uniform', stretched]] as const) {
    it(`match central differences for a tangent read through a ${name} map`, () => {
      const c: PathConstraint = { kind: 'tangent', anchor: 2 };
      const want = numeric(c, x, 0, [map]);
      const got = analytic(c, x, 0, [map]);
      got.forEach((row, k) => row.forEach((d, v) => expect(d).toBeCloseTo(want[k][v], 5)));
    });
  }

  it('measures a tangent\'s miss in the view: a uniform map scales it, a non-uniform one turns the handles', () => {
    const c: PathConstraint = { kind: 'tangent', anchor: 2 };
    const read = (maps?: ConstraintProjections) => {
      const r = new Float64Array(1);
      writeResiduals(c, x, spaceOf(0, maps), r, 0);
      return r[0];
    };
    expect(read([uniform])).toBeCloseTo(4 * read(), 9);
    expect(Math.abs(read([stretched]))).not.toBeCloseTo(Math.abs(read()), 3);
  });
});
