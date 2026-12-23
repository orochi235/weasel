import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { pathCrossings, type PathCrossing, type PathCrossingsOptions } from './pathCrossings';
import { segmentCrossings, segmentSelfCrossing } from './segmentIntersections';
import { boxesNear, pathSegments, type PathSegment } from './pathSegments';
import { pathFromD } from '../paths/pathFromD';
import type { Path } from '../path';
import { circle, runs, star, timeoutFor } from '../pbt.fixture';

const RUNS = runs(200);

type Stop = PathCrossing['a'];

/** What `pathCrossings` promises, by testing every pair of segments whose boxes meet and comparing every pair of crossings. */
function everyPair(paths: readonly Path[], { self, of }: PathCrossingsOptions): PathCrossing[] {
  const segs = paths.map(pathSegments);
  const named = (s: Stop, seg: PathSegment): Stop => {
    const next = seg.index + 1 < seg.count ? seg.index + 1 : seg.closed ? 0 : -1;
    return s.t > 1 - 1e-9 && next >= 0 ? { ...s, index: next, t: 0 } : s;
  };
  const same = (a: Stop, b: Stop) => a.path === b.path && a.sub === b.sub && a.index === b.index && Math.abs(a.t - b.t) < 1e-9;
  const seen: [Stop, Stop][] = [];
  const out: PathCrossing[] = [];
  const add = (i: number, sa: PathSegment, j: number, sb: PathSegment, h: { ta: number; tb: number; x: number; y: number }) => {
    const a = { path: i, sub: sa.sub, index: sa.index, t: h.ta }, b = { path: j, sub: sb.sub, index: sb.index, t: h.tb };
    const u = named(a, sa), v = named(b, sb);
    if (same(u, v) || seen.some(([p, q]) => (same(p, u) && same(q, v)) || (same(p, v) && same(q, u)))) return;
    seen.push([u, v]);
    out.push({ x: h.x, y: h.y, a, b });
  };
  for (let i = 0; i < segs.length; i++) {
    for (let j = i; j < segs.length; j++) {
      if ((i === j && self === false) || (of !== undefined && i !== of && j !== of)) continue;
      segs[i]!.forEach((sa, m) => {
        const own = i === j ? segmentSelfCrossing(sa.pts) : null;
        if (own) add(i, sa, i, sa, own);
        segs[j]!.forEach((sb, n) => {
          if ((i !== j || n > m) && boxesNear(sa.box, sb.box)) for (const h of segmentCrossings(sa.pts, sb.pts)) add(i, sa, j, sb, h);
        });
      });
    }
  }
  return out;
}

describe('pathCrossings, property', () => {
  const small = fc.integer({ min: -6, max: 6 });
  const poly = fc.tuple(fc.array(fc.tuple(small, small), { minLength: 2, maxLength: 40, size: 'max' }), fc.boolean())
    .map(([pts, closed]) => pathFromD(`M${pts.map((p) => p.join(' ')).join(' L')}${closed ? ' Z' : ''}`));

  it('finds what comparing every pair of segments finds, in the same order', async () => {
    const tally = { crossings: 0, large: 0 };
    await fc.assert(fc.property(
      fc.array(fc.oneof({ weight: 3, arbitrary: poly }, star, circle), { maxLength: 7, size: 'max' }),
      fc.constantFrom(undefined, false), fc.constantFrom(undefined, 0, 1, 2),
      (paths, self, of) => {
        const got = pathCrossings(paths, { self, of });
        tally.crossings += got.length;
        if (paths.flatMap(pathSegments).length > 64) tally.large++;
        expect(got).toEqual(everyPair(paths, { self, of }));
      },
    ), RUNS);
    expect(tally.crossings).toBeGreaterThan(RUNS.numRuns);
    // Some are large enough to be answered from a tree.
    expect(tally.large).toBeGreaterThan(RUNS.numRuns / 20);
  }, timeoutFor(200, 3));
});
