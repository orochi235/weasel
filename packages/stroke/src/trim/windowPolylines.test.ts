import { describe, expect, it } from 'vitest';
import {
  type PolygonPath, curveSpan, lengthAtAnchor, lengthAtCurve, lengthTable, pathFromD, pathLengthTable, polygonFromPoints, polylineFromPoints,
  resolveCorners, resolveCornersWithSources, strokeHitTest,
} from '@weasel-js/geom';
import { type Polyline, extractPolylines } from '@weasel-js/geom/tessellate';
import type { StrokeTrim } from '@weasel-js/paint';
import { resolveTrim } from './resolveTrim';
import { trimmedPath } from './trimmedPath';
import { trimSpan } from './trimSpan';
import { windowPolylines as windowSpan } from './windowPolylines';

/** `trim` windowed on straight-edged `polylines`, measured as they stand. */
function windowPolylines(polylines: Polyline[], trim: StrokeTrim) {
  const table = lengthTable(polylines, 2);
  const lengths = resolveTrim(table, trim);
  const span = lengths && curveSpan(table, lengths);
  return span ? windowSpan(polylines, span) : [];
}

/** `trim` windowed on `authored`'s corner-resolved flattening, as the ribbon windows it. */
function windowPath(authored: PolygonPath, trim: StrokeTrim) {
  const polylines = extractPolylines(resolveCorners(authored));
  const span = trimSpan(authored, trim);
  return { polylines, table: pathLengthTable(authored), runs: span ? windowSpan(polylines, span, pathLengthTable(authored)) : [] };
}

function anchored(points: number[], closed: boolean, first = 0): Polyline {
  const n = points.length / 2;
  const ids = Uint32Array.from({ length: n }, (_v, i) => first + i);
  return { points, closed, anchorA: ids, anchorB: ids.slice(), anchorT: new Float32Array(n) };
}

const openL = () => anchored([0, 0, 3, 0, 3, 4], false);
const square = () => anchored([0, 0, 1, 0, 1, 1, 0, 1], true);
const last = (pl: Polyline) => pl.points.slice(-2);

describe('windowPolylines', () => {
  it('cuts an open run at both ends', () => {
    const runs = windowPolylines([openL()], { start: 0.25, end: 0.75 });
    expect(runs).toHaveLength(1);
    const [{ polyline, fromClosed, dashPhase }] = runs;
    expect(polyline.points.slice(0, 2)).toEqual([1.75, 0]);
    expect(last(polyline)[0]).toBe(3);
    expect(last(polyline)[1]).toBeCloseTo(2.25, 12);
    expect(polyline.closed).toBe(false);
    expect(fromClosed).toBe(false);
    expect(dashPhase).toBe(1.75);
  });

  it('cuts a closed run open', () => {
    const runs = windowPolylines([square()], { end: 0.5 });
    expect(runs).toHaveLength(1);
    const [{ polyline, fromClosed, dashPhase }] = runs;
    expect(polyline.points).toEqual([0, 0, 1, 0, 1, 1]);
    expect(polyline.closed).toBe(false);
    expect(fromClosed).toBe(true);
    expect(dashPhase).toBe(0);
  });

  it('opens a closed run through its closing edge', () => {
    const [{ polyline, dashPhase }] = windowPolylines([square()], { start: 0.5, end: 0.875 });
    expect(polyline.points).toEqual([1, 1, 0, 1, 0, 0.5]);
    expect(dashPhase).toBe(2);
  });

  it('ends an opened closed run at the anchor its closing edge reaches', () => {
    const [{ polyline }] = windowPolylines([square()], { start: 0.5 });
    expect(polyline.points).toEqual([1, 1, 0, 1, 0, 0]);
    expect(Array.from(polyline.anchorA!)).toEqual([2, 3, 0]);
    expect(Array.from(polyline.anchorB!)).toEqual([2, 3, 0]);
    const dropped: Polyline = { ...anchored([0, 0, 1, 0, 1, 1, 0, 1], true), closeAnchor: 4 };
    const [{ polyline: d }] = windowPolylines([dropped], { start: 0.5 });
    expect(d.anchorA![2]).toBe(4);
  });

  it('keeps a closed run that the window covers whole', () => {
    const [{ polyline, fromClosed, dashPhase }] = windowPolylines([square()], {});
    expect(polyline.closed).toBe(true);
    expect(polyline.points).toEqual([0, 0, 1, 0, 1, 1, 0, 1]);
    expect(fromClosed).toBe(true);
    expect(dashPhase).toBe(0);
  });

  it('a window ending at a subpath start draws nothing of it', () => {
    const runs = windowPolylines([openL(), anchored([10, 0, 12, 0], false, 3)], { end: { subpath: 1 } });
    expect(runs).toHaveLength(1);
    expect(runs[0].polyline.points).toEqual([0, 0, 3, 0, 3, 4]);
  });

  it('a window starting at a subpath end draws nothing of it', () => {
    const runs = windowPolylines([openL(), anchored([10, 0, 12, 0], false, 3)], { start: { subpath: 1 } });
    expect(runs).toHaveLength(1);
    expect(runs[0].polyline.points).toEqual([10, 0, 12, 0]);
    expect(runs[0].dashPhase).toBe(0);
  });

  it('an empty window draws nothing', () => {
    expect(windowPolylines([openL()], { start: 0.6, end: 0.4 })).toEqual([]);
  });

  it('windows a cornered path in authored numbering', () => {
    const authored = {
      ...polylineFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]),
      corners: [null, { shape: 'round', radius: 20 }, null],
    } as PolygonPath;
    const { table, runs: [{ polyline, dashPhase }] } = windowPath(authored, { end: { anchor: 1 } });
    const [x, y] = last(polyline);
    // The arc's midpoint by arc length, on the curve itself: center (80, 20), radius 20, at -45 degrees.
    expect(x).toBeCloseTo(80 + 20 * Math.SQRT1_2, 0);
    expect(y).toBeCloseTo(20 - 20 * Math.SQRT1_2, 0);
    expect(x + y).toBeCloseTo(100, 6);
    expect(dashPhase).toBe(0);
    let len = 0;
    for (let i = 2; i < polyline.points.length; i += 2) {
      len += Math.hypot(polyline.points[i] - polyline.points[i - 2], polyline.points[i + 1] - polyline.points[i - 1]);
    }
    // The polyline's own length falls short of the exact one by its chords' sag.
    expect(lengthAtAnchor(table, 1) - len).toBeGreaterThanOrEqual(0);
    expect(lengthAtAnchor(table, 1) - len).toBeLessThan(0.2);
  });

  it('keeps a whole closed run closed beside a cut open one', () => {
    expect(windowPolylines([square()], { end: 1 })![0].polyline.closed).toBe(true);
    const runs = windowPolylines([square(), anchored([10, 0, 12, 0], false, 4)], { end: 5 / 6 });
    expect(runs.map((r) => r.polyline.closed)).toEqual([true, false]);
    expect(runs[1].polyline.points).toEqual([10, 0, 11, 0]);
  });

  it('windows a rounded closed path through its closing edge', () => {
    const round = { shape: 'round', radius: 20 } as const;
    const authored = {
      ...polygonFromPoints([{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }, { x: 0, y: 200 }]),
      corners: [round, round, round, round],
    };
    const { polylines, table, runs: [{ polyline, fromClosed, dashPhase }] } = windowPath(authored, { start: { anchor: 3 } });
    const { anchorSources } = resolveCornersWithSources(authored);
    expect(fromClosed).toBe(true);
    // The cut sits on a flattening vertex, the symmetric arc's midpoint; the phase is the
    // untrimmed polyline's own length to that vertex.
    const p = polylines[0].points;
    let at = 0;
    let own = 0;
    for (let i = 1; i < p.length / 2 && Math.hypot(p[at * 2] - polyline.points[0], p[at * 2 + 1] - polyline.points[1]) > 1e-5; i++) {
      own += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
      at = i;
    }
    expect(Math.hypot(p[at * 2] - polyline.points[0], p[at * 2 + 1] - polyline.points[1])).toBeLessThan(1e-5);
    expect(dashPhase).toBeCloseTo(own, 5);
    expect(lengthAtAnchor(table, 3)).toBeGreaterThan(dashPhase);
    // Anchor 0 sits at corner 0's arc end, where the run began, so the window ends there, as authored anchor 0.
    expect(last(polyline)).toEqual(polylines[0].points.slice(0, 2));
    // The closing edge ends at the expanded anchor dropped as a duplicate, not at the run's first.
    const end = polyline.anchorA![polyline.anchorA!.length - 1];
    expect(polylines[0].closeAnchor).toBeDefined();
    expect(end).toBe(polylines[0].closeAnchor);
    expect(end).not.toBe(polylines[0].anchorA![0]);
    expect(anchorSources![end]).toBe(0);
    expect(polyline.anchorB![polyline.anchorB!.length - 1]).toBe(end);
  });

  it('keeps a window one unit long on a route of three million', () => {
    const [{ polyline }] = windowSpan(
      [anchored([0, 0, 3_000_000, 0], false)], { from: { run: 0, segment: 0, t: 0.5 }, to: { run: 0, segment: 0, t: 0.5 + 1 / 3_000_000 } },
    );
    expect(polyline.points[0]).toBe(1_500_000);
    expect(last(polyline)[0]).toBeCloseTo(1_500_001, 6);
  });

  it('interpolates widths at a cut', () => {
    const run: Polyline = { ...anchored([0, 0, 10, 0], false), widths: Float32Array.from([2, 4]) };
    const [{ polyline }] = windowPolylines([run], { start: 0.5 });
    expect(polyline.widths![0]).toBe(3);
    expect(polyline.widths![1]).toBe(4);
  });
});

describe('a trim inside a reversal the flattening keeps none of', () => {
  const path = pathFromD('M0 0 Q11 0 10 0');
  const table = pathLengthTable(path);
  const span = trimSpan(path, { start: 10.075 / table.total })!;

  it('draws the straight piece between its two curve points', () => {
    const [pl] = extractPolylines(path, { flattenTolerance: 1 });
    expect(pl.points).toEqual([0, 0, 10, 0]);
    const [{ polyline, dashPhase }] = windowSpan([{ ...pl, widths: Float32Array.of(2, 4) }], span, table);
    expect(polyline.points[0]).toBeCloseTo(10.075, 6);
    expect(last(polyline)).toEqual([10, 0]);
    expect(Array.from(polyline.widths!)).toEqual([4, 4]);
    expect(dashPhase).toBe(10);
  });

  it('is hit where it draws', () => {
    const hit = (x: number) => strokeHitTest(path, x, 0, 0.01, { flattenTolerance: 1, span });
    expect([hit(10.04), hit(9.9)]).toEqual([true, false]);
  });

  it('draws the same piece where the window goes on into the next subpath', () => {
    const two = pathFromD('M0 0 Q11 0 10 0 M20 0 L30 0');
    const table = pathLengthTable(two);
    const cut = trimSpan(two, { start: 10.075 / table.total })!;
    const out = windowSpan(extractPolylines(two, { flattenTolerance: 1 }), cut, table);
    expect(out).toHaveLength(2);
    expect(last(out[0].polyline)).toEqual([10, 0]);
  });
});

describe('a trim through a loop the flattening keeps none of', () => {
  const LOOP = 'C0 .25 .25 .25 0 0';

  it.each([1, 2])('ends a cut inside them open, and draws the rest of the subpath whole, with %i of them after it', (count) => {
    const path = pathFromD(`M0 0 L100 0 L0 0 ${`${LOOP} `.repeat(count)}Z`);
    const { total } = pathLengthTable(path);
    const { runs } = windowPath(path, { start: 0, end: (200 + (total - 200) / 2) / total });
    // The cut is short of the closing Z, so the run ends there rather than joining at the seam.
    expect(runs).toHaveLength(1);
    expect(runs[0].fromClosed).toBe(true);
    expect(runs[0].polyline.closed).toBe(false);
    expect(runs[0].polyline.points.slice(0, 4)).toEqual([0, 0, 100, 0]);
    expect(Math.hypot(...last(runs[0].polyline))).toBeLessThan(0.25);
    const rest = windowPath(path, { start: (200 + (total - 200) / 2) / total, end: 1 }).runs;
    expect(rest).toHaveLength(1);
    expect(rest[0].polyline.points).toHaveLength(4);
    expect(last(rest[0].polyline)).toEqual([0, 0]);
    const half = windowPath(path, { start: 0, end: 150 / total }).runs[0].polyline;
    expect(last(half)[0]).toBeCloseTo(50, 9);
  });

  it('cuts the exact path inside the loop', () => {
    const path = pathFromD(`M0 0 L100 0 L0 0 ${LOOP} Z`);
    const { total } = pathLengthTable(path);
    const cut = trimmedPath(path, { start: (200 + (total - 200) / 2) / total, end: 1 })!;
    expect(pathLengthTable(cut.path).total).toBeCloseTo((total - 200) / 2, 6);
    const lone = pathFromD(`M0 0 ${LOOP} Z`);
    const half = trimmedPath(lone, { start: 0, end: 0.5 })!;
    expect(pathLengthTable(half.path).total).toBeCloseTo((total - 200) / 2, 6);
  });
});

/** `trim` resolved on `d` and windowed on its flattening at `flattenTolerance`, as the ribbon windows it. */
function windowCoarse(d: string, trim: StrokeTrim, flattenTolerance: number) {
  const path = pathFromD(d);
  const polylines = extractPolylines(path, { flattenTolerance });
  const span = trimSpan(path, trim);
  return { polylines, runs: span ? windowSpan(polylines, span, pathLengthTable(path)) : [], cut: trimmedPath(path, trim) };
}

/** Where quadratic `q` (six coords) is at parameter `t`. */
const onQuad = (q: number[], t: number) => {
  const u = 1 - t;
  return [u * u * q[0] + 2 * u * t * q[2] + t * t * q[4], u * u * q[1] + 2 * u * t * q[3] + t * t * q[5]];
};

describe('what a trim on a coarse flattening reaches, asked of the path', () => {
  it('starts on the exact curve point where the cut projects onto the first point', () => {
    const q = [0, 0, -1, 1, 100, 0];
    const d = `M${q[0]} ${q[1]} Q${q.slice(2).join(' ')}`;
    const at = lengthAtCurve(pathLengthTable(pathFromD(d)), { run: 0, segment: 0, t: 0.005 });
    const { polylines, runs: [run], cut } = windowCoarse(d, { start: { length: at } }, 50);
    expect(polylines[0].points).toEqual([0, 0, 100, 0]);
    const [x, y] = onQuad(q, 0.005);
    expect(x).toBeLessThan(0);
    expect(run.polyline.points[0]).toBeCloseTo(x, 9);
    expect(run.polyline.points[1]).toBeCloseTo(y, 9);
    expect(Array.from((cut!.path as PolygonPath).coords.slice(0, 2))).toEqual([Math.fround(x), Math.fround(y)]);
  });

  it('ends on the exact curve point where the curve overshoots its last chord', () => {
    const q = [0, 0, 101, 1, 100, 0];
    const d = `M${q[0]} ${q[1]} Q${q.slice(2).join(' ')}`;
    const at = lengthAtCurve(pathLengthTable(pathFromD(d)), { run: 0, segment: 0, t: 0.995 });
    const { polylines, runs: [run] } = windowCoarse(d, { end: { length: at } }, 50);
    expect(polylines[0].points).toEqual([0, 0, 100, 0]);
    const [x, y] = onQuad(q, 0.995);
    expect(x).toBeGreaterThan(100);
    expect(last(run.polyline)[0]).toBeCloseTo(x, 9);
    expect(last(run.polyline)[1]).toBeCloseTo(y, 9);
  });

  it('draws a cut curve the flattening left no length as the straight piece between its cuts', () => {
    const d = 'M0 0 Q40 0 0 0';
    const { polylines, runs, cut } = windowCoarse(d, { end: 0.25 }, 100);
    expect(polylines[0].points).toEqual([0, 0, 0, 0]);
    expect(runs).toHaveLength(1);
    const [x0, , x1] = runs[0].polyline.points;
    expect(x0).toBe(0);
    expect(x1).toBeGreaterThan(5);
    expect(cut).not.toBeNull();
    // Covered whole, it is drawn as it stands.
    expect(windowCoarse(d, {}, 100).runs[0].polyline.points).toEqual([0, 0, 0, 0]);
  });

  it('leaves out a dot before a cut that projects onto the start of the next run', () => {
    const d = 'M0 0 L0 0 M40 40 Q36 40 80 40';
    const { runs, cut } = windowCoarse(d, { start: { length: 0.1 } }, 5);
    expect(runs).toHaveLength(1);
    expect(runs[0].polyline.points[0]).toBeLessThan(40);
    expect(cut!.dashPhases).toHaveLength(1);
    // Reaching the very start of the curve, the dot comes back.
    expect(windowCoarse(d, {}, 5).runs).toHaveLength(2);
  });
});

describe('the dash phase of a run cut on a curve', () => {
  it('holds while only the trim\'s end moves', () => {
    // One chord stands for the whole curve, so the tail moves along the same chord the head is cut on.
    const d = 'M0 0 Q50 4 100 0';
    const table = pathLengthTable(pathFromD(d));
    const at = (t: number) => lengthAtCurve(table, { run: 0, segment: 0, t });
    const phases = [0.6, 0.75, 0.9, 1].map((end) => windowCoarse(d, { start: { length: at(0.5) }, end: { length: at(end) } }, 10).runs[0]);
    expect(phases[0].polyline.points).toHaveLength(4);
    for (const run of phases) expect(run.dashPhase).toBeCloseTo(phases[3].dashPhase, 9);
  });

  it('may be negative, to keep the pattern at the first vertex kept', () => {
    const d = 'M0 0 Q0 30 10 0 L100 0';
    const at = lengthAtCurve(pathLengthTable(pathFromD(d)), { run: 0, segment: 0, t: 0.1 });
    const [run] = windowCoarse(d, { start: { length: at } }, 31).runs;
    expect(run.polyline.points.slice(0, 2).map((v) => +v.toFixed(6))).toEqual([0.1, 5.4]);
    expect(run.dashPhase).toBeCloseTo(10 - Math.hypot(9.9, 5.4), 9);
    expect(run.cutAtStart).toBe(true);
  });
});
