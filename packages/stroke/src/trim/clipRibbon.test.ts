/**
 * A clipped ribbon against the trimmed one `tessellateStroke` builds, sampled
 * on a grid the way a rasterizer would: a sample is ink where a triangle
 * covers it, and for the clipped ribbon only where the triangle's
 * interpolated length passes the window too.
 */
import { describe, expect, it } from 'vitest';
import { PATH_L, PATH_M, lengthAtCurve, pathFromD, pathLengthTable, pointAlongPath, type Path } from '@weasel-js/geom';
import type { Mesh } from '@weasel-js/geom/tessellate';
import type { Stroke, StrokeTrim } from '@weasel-js/paint';
import { tessellateStroke } from '../tessellate/stroke';
import { CLIP_CUT, CLIP_WHOLE, clipRibbon } from './clipRibbon';
import { clipWindow } from './clipWindow';

type Keep = (tri: number, w: [number, number, number]) => boolean;

const CELL = 8;
/** The first and last cell the samples fall in, where a triangle reaching past them is filed. */
const [CELL_0, CELL_1] = [-3, 18];
const cellOf = (x: number, y: number) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;

/** A sampler for whether some triangle of `mesh` covers (x, y), and `keep` takes it there. */
function sampler(mesh: Mesh, keep?: Keep): (x: number, y: number) => boolean {
  const { x: ox, y: oy } = mesh.origin ?? { x: 0, y: 0 };
  const v = Float64Array.from(mesh.vertices, (c, i) => c + (i % 2 ? oy : ox)), ix = mesh.indices;
  const cells = new Map<string, number[]>();
  for (let t = 0; t < ix.length; t += 3) {
    const xs = [v[ix[t] * 2], v[ix[t + 1] * 2], v[ix[t + 2] * 2]];
    const ys = [v[ix[t] * 2 + 1], v[ix[t + 1] * 2 + 1], v[ix[t + 2] * 2 + 1]];
    for (let cx = Math.max(Math.floor(Math.min(...xs) / CELL), CELL_0); cx <= Math.min(Math.floor(Math.max(...xs) / CELL), CELL_1); cx++) {
      for (let cy = Math.max(Math.floor(Math.min(...ys) / CELL), CELL_0); cy <= Math.min(Math.floor(Math.max(...ys) / CELL), CELL_1); cy++) {
        const key = `${cx},${cy}`;
        const list = cells.get(key) ?? [];
        list.push(t);
        cells.set(key, list);
      }
    }
  }
  return (x, y) => {
    for (const t of cells.get(cellOf(x, y)) ?? []) {
      const [p, q, r] = [ix[t] * 2, ix[t + 1] * 2, ix[t + 2] * 2];
      const d = (v[q + 1] - v[r + 1]) * (v[p] - v[r]) + (v[r] - v[q]) * (v[p + 1] - v[r + 1]);
      if (d === 0) continue;
      const w0 = ((v[q + 1] - v[r + 1]) * (x - v[r]) + (v[r] - v[q]) * (y - v[r + 1])) / d;
      const w1 = ((v[r + 1] - v[p + 1]) * (x - v[r]) + (v[p] - v[r]) * (y - v[r + 1])) / d;
      const w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      if (!keep || keep(t, [w0, w1, w2])) return true;
    }
    return false;
  };
}

/** The samples where the trimmed and the clipped ribbon disagree, its ends drawn as geometry
 *  for no length, a short one, and one longer than some windows. */
function disagreements(path: Path, stroke: Stroke, trim: StrokeTrim | undefined, insets = { start: 0, end: 0 }, flattenTolerance?: number): [number, number][] {
  return [0, 1.5, 9].flatMap((seam) => disagreementsAt(path, stroke, trim, insets, seam, flattenTolerance));
}

function disagreementsAt(
  path: Path, stroke: Stroke, trim: StrokeTrim | undefined, insets: { start: number; end: number }, seam: number, flattenTolerance?: number,
): [number, number][] {
  const opts = { startInset: insets.start, endInset: insets.end, flattenTolerance };
  const cpu = tessellateStroke(path, { ...stroke, trim }, opts);
  const ribbon = clipRibbon(path, stroke, opts);
  const win = clipWindow(ribbon, path, trim, seam);
  const a = ribbon.trim, ix = ribbon.mesh.indices;
  const keep: Keep = (t, w) => {
    const range = win?.ranges.find((g) => t >= g.firstIndex && t < g.firstIndex + g.indexCount);
    if (!range) return false;
    const vs = [ix[t], ix[t + 1], ix[t + 2]];
    const s = vs.reduce((sum, vi, k) => sum + a[vi * 3] * w[k], 0);
    const [length, kind] = [a[vs[2] * 3 + 1], a[vs[2] * 3 + 2]];
    const inWin = s >= range.from && s <= range.to;
    const whole = range.from <= 0 && length <= range.to;
    return kind === CLIP_WHOLE ? whole : kind === CLIP_CUT ? inWin && !whole : inWin;
  };
  const theirs = sampler(cpu);
  const ours = sampler(ribbon.mesh, keep);
  const ends = win?.ends ? sampler(win.ends) : () => false;
  const out: [number, number][] = [];
  for (let y = -20.31; y < 140; y += 0.5) {
    for (let x = -20.27; x < 140; x += 0.5) {
      if (theirs(x, y) !== (ours(x, y) || ends(x, y))) out.push([x, y]);
    }
  }
  return out;
}

/** How far (x, y) is from segment `k` (x0, y0, x1, y1). */
function toSegment(k: number[], x: number, y: number): number {
  const [x0, y0, x1, y1] = k;
  const dx = x1 - x0, dy = y1 - y0;
  const f = Math.min(Math.max(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy), 0), 1);
  return Math.hypot(x0 + dx * f - x, y0 + dy * f - y);
}

/** The chord of `points` nearest (x, y). */
function chordNear(points: number[], x: number, y: number): number[] {
  let best: number[] = [];
  for (let i = 0; i + 3 < points.length; i += 2) {
    const k = points.slice(i, i + 4);
    if (best.length === 0 || toSegment(k, x, y) < toSegment(best, x, y)) best = k;
  }
  return best;
}

const BASE: Stroke = { paint: { color: '#000' }, width: 8 };
const ZIGZAG = pathFromD('M 0 0 L 60 0 L 60 50 L 110 50');
const SQUARE = pathFromD('M 10 10 L 90 10 L 90 90 L 10 90 Z');
const TWO = pathFromD('M 0 0 L 100 0 M 0 60 L 100 60');

describe('a clipped ribbon draws what the trimmed one does', () => {
  for (const cap of ['butt', 'round', 'square'] as const) {
    for (const join of ['miter', 'round', 'bevel'] as const) {
      it(`${cap} caps, ${join} joins, cut mid-segment`, () => {
        const stroke = { ...BASE, cap, join };
        for (const trim of [{ end: 0.2 }, { start: 0.3, end: 0.7 }, { start: 0.8 }, {}, { start: 0.1, end: 0.95 }]) {
          expect(disagreements(ZIGZAG, stroke, trim), JSON.stringify(trim)).toEqual([]);
        }
      });
    }
  }

  it('on a closed subpath, cut or whole', () => {
    for (const cap of ['butt', 'round'] as const) {
      for (const trim of [{}, { end: 0.4 }, { start: 0.1, end: 0.6 }, { start: 0.55 }]) {
        expect(disagreements(SQUARE, { ...BASE, cap }, trim), `${cap} ${JSON.stringify(trim)}`).toEqual([]);
      }
    }
  });

  it('inside a reversal the flattening keeps none of', () => {
    const none = { start: 0, end: 0 };
    for (const d of ['M 0 40 Q 44 40 40 40', 'M 0 40 Q 44 40 40 40 M 0 80 L 40 80', 'M 40 40 Q 36 40 80 40']) {
      const path = pathFromD(d);
      const { runs: [run], total } = pathLengthTable(path);
      const start = run.points[0] === 0 ? 40.1 : 0.1;
      const trim = { start: start / total, end: (start + 0.4) / total };
      for (const cap of ['round', 'square'] as const) {
        const stroke: Stroke = { ...BASE, cap };
        expect(clipRibbon(path, stroke, { flattenTolerance: 5 }).subpaths[0].polyline.points, d).toHaveLength(4);
        expect(tessellateStroke(path, { ...stroke, trim }, { flattenTolerance: 5 }).indices.length, d).toBeGreaterThan(0);
        for (const t of [trim, { start: trim.start }, { end: trim.end }]) {
          // A cut in the overshoot past the chord's end ends the trimmed run on the curve, and this on the chord.
          const cuts = [t.start, t.end].flatMap((at) => (at === undefined ? [] : [pointAlongPath(path, at)!.point]));
          const off = disagreements(path, stroke, t, none, 5).filter(([x, y]) => cuts.every((c) => Math.hypot(x - c.x, y - c.y) > (BASE.width as number)));
          expect(off, `${d} ${cap} ${JSON.stringify(t)}`).toEqual([]);
        }
      }
    }
  });

  it('asks the path, not the flattening, whether a cut is at a run\'s start or the run is a dot', () => {
    const none = { start: 0, end: 0 };
    // The cut at 0.1 projects onto the start of the curve's one chord; the dot before it is outside the trim.
    const reversal = pathFromD('M0 0 L0 0 M40 40 Q36 40 80 40');
    const nearDot = ([x, y]: [number, number]) => Math.hypot(x, y) < 10;
    for (const cap of ['round', 'square'] as const) {
      const stroke: Stroke = { ...BASE, cap };
      const trimmed = tessellateStroke(reversal, { ...stroke, trim: { start: { length: 0.1 } } }, { flattenTolerance: 5 });
      expect(Array.from(trimmed.vertices).some((v, i) => i % 2 === 0 && Math.hypot(v, trimmed.vertices[i + 1]) < 10), cap).toBe(false);
      expect(disagreements(reversal, stroke, { start: { length: 0.1 } }, none, 5).filter(nearDot), cap).toEqual([]);
    }
    // A curve the flattening leaves no length, cut, is the straight piece between its cuts.
    const collapsed = pathFromD('M0 0 Q40 0 0 0');
    expect(clipRibbon(collapsed, BASE, { flattenTolerance: 100 }).subpaths[0].polyline.points).toEqual([0, 0, 0, 0]);
    for (const cap of ['butt', 'round'] as const) {
      const stroke: Stroke = { ...BASE, cap };
      expect(tessellateStroke(collapsed, { ...stroke, trim: { end: 0.25 } }, { flattenTolerance: 100 }).indices.length).toBeGreaterThan(0);
      expect(disagreements(collapsed, stroke, { end: 0.25 }, none, 100), cap).toEqual([]);
    }
  });

  it('dashes a piece it rebuilds inside a bend the flattening keeps none of', () => {
    // Both cuts project onto the start of the one chord, but the stretch between them is longer than a dash; the
    // second window runs on from the subpath before into the bend.
    const path = pathFromD('M-50 60 L50 60 M0 0 Q-20 20 100 0');
    const table = pathLengthTable(path);
    const at = (t: number) => ({ length: lengthAtCurve(table, { run: 1, segment: 0, t }) });
    const none = { start: 0, end: 0 };
    for (const cap of ['butt', 'round'] as const) {
      const stroke: Stroke = { ...BASE, width: 2, cap, dash: [1, 20] };
      for (const trim of [{ start: at(0.02), end: at(0.12) }, { start: 0.2, end: at(0.12) }]) {
        expect(disagreements(path, stroke, trim, none, 30), `${cap} ${JSON.stringify(trim)}`).toEqual([]);
      }
    }
  });

  it('across subpaths', () => {
    for (const trim of [{ start: 0.2, end: 0.8 }, { start: 0.6 }, { end: 0.3 }]) {
      expect(disagreements(TWO, { ...BASE, cap: 'round' }, trim), JSON.stringify(trim)).toEqual([]);
    }
  });

  it('on a short subpath 1e8 units along, cut within it', () => {
    const open = 'M 0 60 L 100 60', closed = 'M 10 40 L 90 40 L 90 100 L 10 100 Z';
    // A thousand passes of 1e5 units, off to one side.
    const passes = `M 0 -900 ${Array.from({ length: 1000 }, (_, i) => `L ${i % 2 ? 0 : 1e5} -900`).join(' ')}`;
    for (const [d, length] of [[open, 100], [closed, 280]] as const) {
      const path = pathFromD(`${passes} ${d}`);
      const at = (s: number) => (1e8 + s * length) / (1e8 + length);
      for (const trim of [{ start: at(0.31), end: at(0.67) }, { start: at(0.4) }, { end: at(0.55) }]) {
        expect(disagreements(path, { ...BASE, cap: 'round' }, trim), `${d} ${JSON.stringify(trim)}`).toEqual([]);
      }
    }
  });

  it('with insets for heads at each run end', () => {
    for (const trim of [{ start: 0.2, end: 0.8 }, { start: 0.6 }, { end: 0.3 }, { start: 0.45, end: 0.55 }]) {
      expect(disagreements(TWO, { ...BASE, cap: 'square' }, trim, { start: 6, end: 9 }), JSON.stringify(trim)).toEqual([]);
    }
  });

  it('dashed, the pattern staying where the untrimmed stroke puts it', () => {
    for (const cap of ['butt', 'round'] as const) {
      const stroke: Stroke = { ...BASE, cap, dash: [14, 10] };
      for (const trim of [{ end: 0.27 }, { start: 0.33, end: 0.71 }, { start: 0.5 }]) {
        expect(disagreements(ZIGZAG, stroke, trim), `${cap} ${JSON.stringify(trim)}`).toEqual([]);
        expect(disagreements(SQUARE, stroke, trim), `${cap} ${JSON.stringify(trim)}`).toEqual([]);
      }
    }
  });

  it('on a curve, differs only beside the chord a cut lands on: the trimmed run ends on the curve, this on the chord', () => {
    const curve = pathFromD('M 0 100 C 20 0 100 0 120 100');
    const { points } = clipRibbon(curve, BASE).subpaths[0].polyline;
    for (const cap of ['butt', 'round'] as const) {
      for (const [start, end] of [[0.2, 0.6], [0, 0.45], [0.7, 1]]) {
        const cuts = [start, end].filter((t) => t > 0 && t < 1).map((t) => pointAlongPath(curve, t)!.point);
        const chords = cuts.map((c) => chordNear(points, c.x, c.y));
        for (const [x, y] of disagreements(curve, { ...BASE, cap }, { start, end })) {
          expect(Math.min(...chords.map((k) => toSegment(k, x, y))), `${cap} ${start}-${end} at ${x},${y}`)
            .toBeLessThan(BASE.width as number);
        }
      }
    }
  });

  it('draws a dot subpath the window reaches at its first or last run', () => {
    const cases: [string, StrokeTrim][] = [
      ['M0 0 L0 0 M10 0 L100 0', {}], ['M0 0 L0 0 M10 0 L100 0', { end: 0.5 }],
      ['M10 0 L100 0 M120 0 L120 0', {}], ['M10 0 L100 0 M120 0 L120 0', { start: 0.5 }],
    ];
    for (const [d, trim] of cases) {
      expect(disagreements(pathFromD(d), { ...BASE, cap: 'round' }, trim), `${d} ${JSON.stringify(trim)}`).toEqual([]);
    }
  });

  it('draws a path of dots whole with no trim', () => {
    const dots = pathFromD('M10 10 L10 10 M40 10 L40 10');
    expect(clipWindow(clipRibbon(dots, { ...BASE, cap: 'round' }), dots, undefined)).not.toBeNull();
    expect(disagreements(dots, { ...BASE, cap: 'round' }, undefined)).toEqual([]);
  });

  it('keeps a dash dot inside a window short enough that its two ends overlap', () => {
    for (const cap of ['round', 'square'] as const) {
      const stroke: Stroke = { ...BASE, cap, dash: [0, 10] };
      expect(disagreements(pathFromD('M0 0 L100 0'), stroke, { start: 0.18, end: 0.22 }), cap).toEqual([]);
    }
  });

  it('keeps the dot or cap a dash puts exactly on a cut', () => {
    // [0, 10] puts a dot on every tenth unit; [10, 10] starts a dash at 0, 20, … and ends one at 10, 30, ….
    const line = pathFromD('M0 0 L100 0');
    const cases: [readonly number[], number, number][] = [
      [[0, 10], 20, 80], [[0, 10], 20, 95], [[0, 10], 5, 80],
      [[10, 10], 20, 80], [[10, 10], 10, 70], [[10, 10], 20, 70], [[10, 10], 10, 80],
    ];
    for (const cap of ['round', 'square'] as const) {
      for (const [dash, start, end] of cases) {
        const trim = { start: { length: start }, end: { length: end } };
        expect(disagreements(line, { ...BASE, cap, dash: [...dash] }, trim), `${cap} [${dash}] ${start}–${end}`).toEqual([]);
      }
    }
  });

  it('rebuilds an end whose last chord is shorter than any length it measures', () => {
    const path = pathFromD('M0 0 L10 0 L10 0.0000000001');
    const stroke: Stroke = { ...BASE, cap: 'round' };
    const ends = clipWindow(clipRibbon(path, stroke), path, { start: 0.7 }, 2)?.ends;
    expect(ends && sampler(ends)(9.75, 0.25)).toBe(true);
    for (const cap of ['butt', 'round', 'square'] as const) {
      for (const trim of [{ start: 0.7 }, { end: 0.7 }, {}]) {
        expect(disagreements(path, { ...BASE, cap }, trim), `${cap} ${JSON.stringify(trim)}`).toEqual([]);
      }
    }
  });

  it('rebuilds a start whose first chord is shorter than any length it measures', () => {
    const path = pathFromD('M10 0.0000000001 L10 0 L0 0');
    for (const cap of ['butt', 'round', 'square'] as const) {
      expect(disagreements(path, { ...BASE, cap }, { end: 0.3 }), cap).toEqual([]);
    }
  });

  it('ends at a cut on a join with no join', () => {
    expect(disagreements(pathFromD('M0 0 L10 0 L10 10'), { ...BASE, join: 'miter' }, { end: 0.5 })).toEqual([]);
  });

  it('keeps a tapered corner the shape tessellation gives it while the overlap strip cuts its segments', () => {
    const stroke: Stroke = { ...BASE, join: 'miter', vertexWidths: [10, 40, 40] };
    expect(disagreements(pathFromD('M0 0 L100 0 L100 100'), stroke, { end: 101 / 200 })).toEqual([]);
  });

  it('keeps a corner that bevels for its taper beveled under a dash that cuts its segments', () => {
    const stroke: Stroke = { ...BASE, width: 1, join: 'miter', vertexWidths: [2, 6, 6], dash: [20, 75] };
    const path = pathFromD('M0 0 L100 0 L100 100');
    for (const trim of [{}, { start: 0.4 }, { start: 0.45, end: 0.6 }]) {
      expect(disagreements(path, stroke, trim), JSON.stringify(trim)).toEqual([]);
    }
  });

  it('draws nothing for an empty window', () => {
    expect(clipWindow(clipRibbon(ZIGZAG, BASE), ZIGZAG, { start: 0.6, end: 0.4 })).toBeNull();
  });
});

describe('clipRibbon on a long path', () => {
  it('caps a cut end far from the origin', () => {
    const path: Path = {
      kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_L]),
      coords: Float32Array.of(1e17, 0, 1.0001e17, 0), fillRule: 'nonzero',
    };
    const ribbon = clipRibbon(path, { paint: { color: '#000' }, width: 1e11, cap: 'round' });
    const ends = clipWindow(ribbon, path, { end: 0.5 }, 1e10)!.ends!;
    const cut = Math.fround(1e17) + (Math.fround(1.0001e17) - Math.fround(1e17)) / 2;
    const xs = ends.vertices.filter((_, i) => i % 2 === 0);
    expect(Math.max(...xs) - cut).toBeGreaterThan(0.4e11);
  });

  it('draws subpaths a trim covers whole in one range, and each cut one in its own', () => {
    const path = pathFromD('M0 0 L10 0 M0 10 L10 10 M0 20 L10 20 M0 30 L10 30');
    const ribbon = clipRibbon(path, { paint: { kind: 'solid', color: '#000' }, width: 2 });
    const all = ribbon.mesh.indices.length;
    const spans = (trim: StrokeTrim | undefined) => clipWindow(ribbon, path, trim)!.ranges.map((g) => [g.firstIndex / all * 4, g.indexCount / all * 4]);
    expect(spans(undefined)).toEqual([[0, 4]]);
    expect(spans({})).toEqual([[0, 4]]);
    expect(spans({ start: 0.1, end: 0.9 })).toEqual([[0, 1], [1, 2], [3, 1]]);
    expect(spans({ start: 0.3, end: 0.45 })).toEqual([[1, 1]]);
    expect(spans({ end: 0.6 })).toEqual([[0, 2], [2, 1]]);
  });
});

describe('clipRibbon with a start inset', () => {
  it('measures a run from the vertex its inset snapped to, far from the origin', () => {
    const path: Path = {
      kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_L, PATH_L]),
      coords: Float32Array.of(1000000, 0, 1000010, 0, 1000100, 0), fillRule: 'nonzero',
    };
    const [piece] = clipRibbon(path, { paint: { color: '#000' }, width: 2 }, { startInset: 10 - 1e-5 }).subpaths[0].pieces;
    expect(piece.points[0]).toBe(1000010);
    expect(piece.lengths![0]).toBe(10);
    expect(piece.lengths!.at(-1)).toBe(100);
  });

  it('measures a run from where its inset cut, though the path comes back through that point later', () => {
    // The inset lands at (50, 0) in the first segment; the third segment ends on (50, 0) again, far later.
    const path = pathFromD('M0 0 L100 0 L100 100 L50 0 L0 100');
    const stroke = { ...BASE, width: 4 };
    const [piece] = clipRibbon(path, stroke, { startInset: 50 }).subpaths[0].pieces;
    expect(piece.lengths![0]).toBe(50);
    expect(disagreements(path, stroke, { end: { length: 80 } }, { start: 50, end: 0 })).toEqual([]);
  });
});
