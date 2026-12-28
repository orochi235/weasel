import { describe, expect, it } from 'vitest';
import { extractPolylines } from '../tessellate/polyline';
import { segmentLength } from '../paths/segmentLength';
import { PATH_C, PATH_L, PATH_M, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import { polygonFromPoints, rectPath } from '../paths/builder';
import { resolveCornersWithSources } from '../paths/corners';
import { pathFromD } from '../paths/pathFromD';
import type { CornerSpec } from '../paths/cornerSpec';
import {
  anchorAtLength, lengthAtAnchor, lengthAtSegmentFraction, lengthAtSubpath, lengthTable, type LengthRun,
} from './lengthTable';
import { curveSpan, lengthAtCurve, runSegments } from './curvePosition';
import { pointAtLength } from './positions';
import { pathLengthTable } from './pathTable';

/** A run whose every point is an anchor, numbered from `first`. */
function anchored(points: number[], closed: boolean, first: number, dim = 2): LengthRun {
  const n = points.length / dim;
  const ids = Array.from({ length: n }, (_v, i) => first + i);
  return { points, closed, anchorA: ids, anchorB: ids, anchorT: new Array<number>(n).fill(0) };
}

const openL = () => lengthTable([anchored([0, 0, 3, 0, 3, 4], false, 0)], 2);

describe('lengthTable', () => {
  it('measures curves against the geometry supplied at construction', () => {
    const controls = [5, 0];
    const points = [0, 0, 10, 0];
    const table = lengthTable([{ points, controls: [controls], closed: false }], 2);
    controls[1] = 10;
    points[2] = 20;
    const { point } = pointAtLength(table, table.total);
    expect(point[0]).toBeCloseTo(10);
    expect(point[1]).toBe(0);
  });

  it('measures an open L', () => {
    const t = openL();
    expect(t.total).toBe(7);
    expect(lengthAtAnchor(t, 1)).toBe(3);
    expect(lengthAtAnchor(t, 1.5)).toBe(5);
    expect(t.segments).toBe(2);
  });

  it("counts a closed run's closing edge", () => {
    const t = lengthTable([anchored([0, 0, 1, 0, 1, 1, 0, 1], true, 0)], 2);
    expect(t.total).toBe(4);
    expect(t.segments).toBe(4);
    expect(lengthAtAnchor(t, 3.5)).toBe(3.5);
  });

  it('throws on a curve of more than two control points, or controls not a whole number of points', () => {
    const run = (ctl: number[]): LengthRun => ({ points: [0, 0, 10, 0], closed: false, controls: [ctl] });
    expect(() => lengthTable([run([2, 5, 4, 5, 6, 5])], 2)).toThrow(RangeError);
    expect(() => lengthTable([run([2, 5, 4])], 2)).toThrow(RangeError);
    expect(() => lengthTable([run([2, 5, 4, 5])], 2)).not.toThrow();
  });

  it('pen lift covers no distance', () => {
    const t = lengthTable([anchored([0, 0, 1, 0], false, 0), anchored([5, 0, 6, 0], false, 2)], 2);
    expect(t.total).toBe(2);
    expect(Array.from(t.runStart)).toEqual([0, 1, 2]);
    expect(lengthAtAnchor(t, 1.5)).toBe(1);
    expect(lengthAtSubpath(t, 1)).toBe(1);
    expect(lengthAtSubpath(t, 1.5)).toBe(1.5);
    expect(t.segments).toBe(2);
  });

  it('maps corner-expanded anchors to authored numbering', () => {
    // The corner at authored anchor 1 cut into expanded anchors 1 and 2, its arc stood in for by a chord.
    const run = anchored([0, 0, 2, 0, 3, 1, 3, 4], false, 0);
    const t = lengthTable([run], 2, Uint32Array.from([0, 1, 1, 2]));
    const arcStart = 2;
    const arcEnd = 2 + Math.SQRT2;
    expect(lengthAtAnchor(t, 1)).toBeCloseTo((arcStart + arcEnd) / 2, 12);
    expect(lengthAtAnchor(t, 2)).toBeCloseTo(t.total, 12);
    expect(t.segments).toBe(2);
  });

  it('reads a flattened closed rect', () => {
    const t = lengthTable(extractPolylines(rectPath(0, 0, 2, 1)), 2);
    expect(t.total).toBe(6);
    expect(t.segments).toBe(4);
    expect(lengthAtAnchor(t, 4)).toBe(6);
  });

  it('pointAtLength gives point and unit tangent', () => {
    const { point, tangent } = pointAtLength(openL(), 5);
    expect(point).toEqual([3, 2, 0]);
    expect(tangent).toEqual([0, 1, 0]);
  });

  it('works in 3 components', () => {
    const t = lengthTable([{ points: [0, 0, 0, 0, 0, 2], closed: false }], 3);
    expect(t.total).toBe(2);
    expect(pointAtLength(t, 1)).toEqual({ point: [0, 0, 1], tangent: [0, 0, 1] });
  });

  it('lengthAtSegmentFraction is equal time per segment', () => {
    const t = openL();
    expect(lengthAtSegmentFraction(t, 0.5)).toBe(3);
    expect(lengthAtSegmentFraction(t, 0.75)).toBe(5);
  });

  it('skips a pen lift under segment pace', () => {
    const t = lengthTable([anchored([0, 0, 1, 0], false, 0), anchored([5, 0, 7, 0], false, 2)], 2);
    expect(lengthAtSegmentFraction(t, 0.75)).toBe(2);
  });

  it('clamps queries to the path', () => {
    const t = openL();
    expect(lengthAtAnchor(t, -3)).toBe(0);
    expect(lengthAtAnchor(t, 40)).toBe(7);
    expect(lengthAtSubpath(t, 9)).toBe(7);
    expect(pointAtLength(t, 99).point).toEqual([3, 4, 0]);
  });

  it('puts a closed rounded square in authored numbering', () => {
    const round: CornerSpec = { shape: 'round', radius: 20 };
    const square = { ...polygonFromPoints([{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }, { x: 0, y: 200 }]), corners: [round, round, round, round] };
    const { path, anchorSources } = resolveCornersWithSources(square);
    expect(anchorSources).not.toBeNull();
    const t = lengthTable(extractPolylines(path), 2, anchorSources);
    // The run starts where corner 0's arc ends, so each side is a straight 160 then an arc; coords are float32.
    const arc = t.total / 4 - 160;
    expect(arc).toBeGreaterThan(28.5);
    expect(lengthAtAnchor(t, 0)).toBe(0);
    expect(lengthAtAnchor(t, 1)).toBeCloseTo(160 + arc / 2, 4);
    expect(lengthAtAnchor(t, 2)).toBeCloseTo(320 + arc * 1.5, 4);
    expect(lengthAtAnchor(t, 4)).toBe(t.total);
    expect(t.segments).toBe(4);
  });

  it('counts a closing edge dropped as a duplicate, straight or curved', () => {
    const straight = lengthTable(extractPolylines(pathFromD('M0,0 L1,0 L1,1 L0,1 L0,0 Z')), 2);
    const curved = lengthTable(extractPolylines(pathFromD('M0,0 L1,0 L1,1 L0,1 C0,0.66 0,0.33 0,0 Z')), 2);
    expect(straight.segments).toBe(4);
    expect(curved.segments).toBe(4);
    expect(lengthAtAnchor(straight, 4)).toBe(4);
    expect(lengthAtAnchor(straight, 4.5)).toBe(4);
    expect(lengthAtSegmentFraction(straight, 0.75)).toBe(3);
  });

  it('measures a closed cubic even when flattening leaves one point', () => {
    const table = pathLengthTable(pathFromD('M0 0 C.01 0 .01 .01 0 0 Z'));
    expect(table.total).toBeGreaterThan(0.01);
  });

  describe('small loops after a return to the start', () => {
    // Each loop is within flattening tolerance of its one endpoint, so the flattening keeps none of it.
    const LOOP = 'C0 .25 .25 .25 0 0';
    const loop = segmentLength([0, 0, 0, 0.25, 0.25, 0.25, 0, 0], 2);

    it.each([[1, 'M0 0 L100 0 L0 0'], [2, 'M0 0 L100 0 L0 0'], [1, 'M0 0'], [2, 'M0 0']])('measures %i of them after %s', (count, before) => {
      const drawn = before === 'M0 0' ? 0 : 2;
      const t = pathLengthTable(pathFromD(`${before} ${`${LOOP} `.repeat(count)}Z`));
      expect(t.total).toBeCloseTo(drawn * 100 + count * loop, 9);
      expect(t.segments).toBe(drawn + count);
      expect(runSegments(t, 0)).toBe(drawn + count);
      expect(lengthAtAnchor(t, drawn + count)).toBe(t.total);
      const half = curveSpan(t, { from: 0, to: t.total - loop / 2 })!.to;
      expect(half.segment).toBe(drawn + count - 1);
      const { point } = pointAtLength(t, t.total - loop / 2);
      expect(Math.hypot(point[0], point[1])).toBeGreaterThan(0.1);
    });
  });

  it('a spread copy keeps authored numbering', () => {
    const run = anchored([0, 0, 2, 0, 3, 1, 3, 4], false, 0);
    const t = lengthTable([run], 2, Uint32Array.from([0, 1, 1, 2]));
    const copy = { ...t };
    expect(lengthAtAnchor(copy, 1)).toBe(lengthAtAnchor(t, 1));
    expect(pointAtLength(copy, 1).point).toEqual([1, 0, 0]);
  });

  it('refuses a table built by hand', () => {
    const t = openL();
    const hand = { dim: t.dim, runs: t.runs, total: t.total, runStart: t.runStart, segments: t.segments };
    // @ts-expect-error Queries require a table built by the factory.
    expect(() => lengthAtAnchor(hand, 1)).toThrow(/lengthTable/);
  });

  it('numbers a run that names no anchors on from the last one the run before it names', () => {
    const line = [0, 0, 10, 0];
    const t = lengthTable([anchored(line, false, 10), { points: line, closed: false }], 2);
    expect(t.segments).toBe(2);
    expect(lengthAtAnchor(t, 11)).toBe(10);
    expect(lengthAtAnchor(t, 12.5)).toBe(15);
    // A flattened curve has more points than anchors.
    const flattened = { points: [0, 0, 5, 0, 10, 0], closed: false, anchorA: [0, 0, 1], anchorB: [0, 1, 1], anchorT: [0, 0.5, 0] };
    expect(lengthAtAnchor(lengthTable([flattened, { points: line, closed: false }], 2), 2.5)).toBe(15);
  });

  it('puts the anchor dropped from a closed point at its length', () => {
    const t = pathLengthTable(pathFromD('M0 0 L0 0 Z M0 0 L5 0'));
    expect(lengthAtAnchor(t, 1)).toBe(0);
    expect(lengthAtAnchor(t, 3)).toBe(5);
  });

  it("refuses an edit to a table's runs", () => {
    const [run] = openL().runs;
    // @ts-expect-error A table's lengths are measured from its runs once.
    run.points = [0, 0, 20, 0];
    // @ts-expect-error As above.
    run.closed = true;
    // @ts-expect-error As above.
    run.controls = [];
  });

  it('starts at the first drawn segment after a stationary subpath', () => {
    const table = pathLengthTable(pathFromD('M0 0 L0 0 M100 0 L110 0'));
    expect(pointAtLength(table, 0)).toEqual({ point: [100, 0, 0], tangent: [1, 0, 0] });
  });

  it('answers a path with no length at its first point, whether or not that subpath draws', () => {
    for (const d of ['M10 20 M30 40', 'M10 20 L10 20 M30 40', 'M10 20 M30 40 L30 40']) {
      expect(pointAtLength(pathLengthTable(pathFromD(d)), 0)).toEqual({ point: [10, 20, 0], tangent: [0, 0, 0] });
    }
  });

  it('anchorAtLength answers the later anchor where a pen lift sits at length 0', () => {
    const t = lengthTable([{ points: [0, 0, 0, 0], closed: false }, { points: [10, 0, 20, 0], closed: false }], 2);
    expect(anchorAtLength(t, 0)).toBe(2);
  });

  it('anchorAtLength inverts lengthAtAnchor', () => {
    const t = lengthTable([anchored([0, 0, 3, 0, 3, 4], false, 0), anchored([10, 0, 10, 2], false, 3)], 2);
    for (const a of [0, 0.5, 1, 1.25, 3, 3.5, 4]) expect(anchorAtLength(t, lengthAtAnchor(t, a))).toBeCloseTo(a, 12);
    expect(anchorAtLength(t, -1)).toBe(0);
    expect(anchorAtLength(t, 99)).toBe(4);
  });

  it('gives a curve with a retracted handle the direction it leaves and arrives in, not its chord', () => {
    const r = Math.SQRT1_2;
    const out = pathLengthTable(pathFromD('M0,0 C0,0 10,10 20,0'));
    const start = pointAtLength(out, 0).tangent;
    expect(start[0]).toBeCloseTo(r, 12);
    expect(start[1]).toBeCloseTo(r, 12);
    const back = pathLengthTable(pathFromD('M20,0 C10,10 0,0 0,0'));
    const end = pointAtLength(back, back.total).tangent;
    expect(end[0]).toBeCloseTo(-r, 5);
    expect(end[1]).toBeCloseTo(-r, 5);
  });
});

describe('a subpath a drawing command opens after Z, with no M', () => {
  // M0 0 L10 0 L10 10 Z L20 20: the last L draws from the closed triangle's start, and is anchor 3.
  const path = {
    kind: 'polygon' as const, commands: new Uint8Array([0, 1, 1, 4, 1]),
    coords: new Float32Array([0, 0, 10, 0, 10, 10, 20, 20]), fillRule: 'nonzero' as const,
  };
  const t = pathLengthTable(path);
  const triangle = 20 + Math.hypot(10, 10);

  it('keeps its anchor queries on the subpath that length is on', () => {
    expect(anchorAtLength(t, 40)).toBe(3);
    expect(anchorAtLength(t, 10)).toBe(1);
    expect(lengthAtAnchor(t, 0.5)).toBe(5);
    expect(lengthAtAnchor(t, 2.5)).toBeCloseTo(20 + Math.hypot(10, 10) / 2, 9);
  });

  it('counts the segment with no start anchor as a segment', () => {
    expect(t.segments).toBe(4);
    expect(lengthAtSegmentFraction(t, 0.5)).toBeCloseTo(20, 9);
    expect(lengthAtSegmentFraction(t, 2.5 / 4)).toBeCloseTo(triangle - Math.hypot(10, 10) / 2, 9);
    expect(lengthAtSegmentFraction(t, 0.75)).toBeCloseTo(triangle, 9);
    expect(lengthAtSegmentFraction(t, 3.5 / 4)).toBeCloseTo(triangle + Math.hypot(20, 20) / 2, 9);
  });
});

describe('lengthAtSegmentFraction goes through every segment without a jump', () => {
  /** The path `d`'s commands make with none added: `pathFromD` opens a subpath drawn after `Z` with an `M`. */
  const asWritten = (d: string): PolygonPath => {
    const commands: number[] = [], coords: number[] = [];
    for (const [, letter, numbers] of d.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
      commands.push({ M: PATH_M, L: PATH_L, C: PATH_C, Z: PATH_Z }[letter as 'M' | 'L' | 'C' | 'Z']);
      coords.push(...numbers.trim().split(/\s+/).filter(Boolean).map(Number));
    }
    return { kind: 'polygon', commands: new Uint8Array(commands), coords: new Float32Array(coords), fillRule: 'nonzero' };
  };

  /** The table's fractions at each whole segment, against the lengths the segments run between. */
  const stationsOf = (t: ReturnType<typeof pathLengthTable>): number[] =>
    Array.from({ length: t.segments + 1 }, (_, k) => lengthAtSegmentFraction(t, k / t.segments));

  it.each([
    ['a drawing command after Z', 'M0 0 L10 0 Z L20 0', [0, 10, 20, 40]],
    ['two of them, closed again', 'M0 0 L10 0 Z L20 0 Z L0 5', [0, 10, 20, 40, 60, 65]],
    ['a returning anchor and Z', 'M0 0 L10 0 L0 0 Z L20 0', [0, 10, 20, 40]],
    ['a start no M authored', 'L10 0 L10 10 Z L0 30', [0, 10, 20, 20 + Math.hypot(10, 10), 50 + Math.hypot(10, 10)]],
  ])('through %s', (_name, d, stations) => {
    const t = pathLengthTable(asWritten(d));
    expect(t.segments).toBe(stations.length - 1);
    stationsOf(t).forEach((s, k) => expect(s).toBeCloseTo(stations[k], 9));
    for (let i = 0; i < 1000; i++) {
      expect(lengthAtSegmentFraction(t, (i + 1) / 1000) - lengthAtSegmentFraction(t, i / 1000)).toBeLessThan(0.21);
    }
  });

  it('for random subpaths, open or closed, opened by M or not, at any scale and distance from the origin', () => {
    let seed = 11;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let trial = 0; trial < 200; trial++) {
      const scale = 10 ** (Math.floor(rnd() * 7) - 3);
      const far = rnd() < 0.5 ? 0 : 1000 * scale;
      const at = (): string => `${far + rnd() * scale} ${far - rnd() * scale}`;
      let d = `M${at()}`;
      let closed = false;
      for (let k = 0; k < 12; k++) {
        const pick = rnd();
        if (pick < 0.15 && !closed) { d += ' Z'; closed = true; continue; }
        if (pick < 0.25) { d += ` M${at()}`; closed = false; continue; }
        d += pick < 0.7 ? ` L${at()}` : ` C${at()} ${at()} ${at()}`;
        closed = false;
      }
      const t = pathLengthTable(asWritten(d));
      const drawn = t.runs.flatMap((_run, r) => Array.from({ length: runSegments(t, r) }, (_, k) => ({ run: r, segment: k, t: 1 })));
      expect(t.segments, d).toBe(drawn.length);
      expect(lengthAtSegmentFraction(t, 0)).toBe(0);
      drawn.forEach((end, k) => {
        expect(lengthAtSegmentFraction(t, (k + 1) / drawn.length) / t.total, d).toBeCloseTo(lengthAtCurve(t, end) / t.total, 9);
      });
    }
  });
});

describe('pointAtLength beside a segment with no length', () => {
  it("takes a curved neighbor's own direction, not its chord", () => {
    const t = lengthTable([{ points: [0, 0, 0, 0, 100, 100], closed: false, controls: [null, [50, 0, 100, 50]] }], 2);
    const { tangent } = pointAtLength(t, 0);
    expect(tangent[0]).toBeCloseTo(1, 9);
    expect(tangent[1]).toBeCloseTo(0, 9);
  });
});

it('counts a zero-length authored closing edge in curve queries', () => {
  const path = pathFromD('M0 0 L0 0 Z');
  for (const table of [pathLengthTable(path), lengthTable(extractPolylines(path), 2)]) {
    expect(runSegments(table, 0)).toBe(1);
    expect(table.segments).toBe(1);
    expect(lengthAtAnchor(table, 1)).toBe(0);
  }
});

it('preserves every closing anchor when measuring flattened paths', () => {
  const d = 'M0 0 L10 0 L0 0 L0 0 Z';
  const closed = pathFromD(d);
  const flat = lengthTable(extractPolylines(closed), 2);
  expect(flat.segments).toBe(3);
  expect(lengthAtSegmentFraction(flat, 0.5)).toBe(15);
  const following = pathFromD(d + ' M1 1 L4 5');
  const sources = Uint32Array.from([0, 1, 2, 3, 4, 5]);
  const table = lengthTable(extractPolylines(following), 2, sources);
  const direct = pathLengthTable(following);
  expect(table.segments).toBe(direct.segments);
  for (const id of sources) expect(lengthAtAnchor(table, id)).toBe(lengthAtAnchor(direct, id));
});
