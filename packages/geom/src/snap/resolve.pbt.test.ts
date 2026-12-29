/** `resolveSnap` and its bounded solve against answers found by trying everything. */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { distance } from '../points';
import { eighth, runs, timeoutFor } from '../pbt.fixture';
import { nearestInSpan, nearestInSpanOf, type Span } from './boundedSpan';
import { flatDim, intersectFlats, nearestOnFlat, type Flat, type Vec } from './flat';
import { minNormSolve } from './minNorm';
import { resolveSnap, type SnapCandidate, type SnapProblem } from './resolve';
import { screenMetric } from './screenMetric';

const RUNS = runs(300);
const TIMEOUT = timeoutFor(300, 3);
const EPS = 1e-6;

const minus = (a: Vec, b: Vec): Vec => a.map((v, i) => v - b[i]!);
const plus = (a: Vec, b: Vec): Vec => a.map((v, i) => v + b[i]!);

/** The ranking keys of the best combination of `prob`'s candidates, over every subset of them: 2D, an isotropic view. */
function bestOfAll(prob: SnapProblem<null>): { targetCodim: number; codim: number; px: number } {
  const zoom = prob.toScreen([1, 0])[0]!;
  const base = nearestOnFlat(prob.input, prob.delta0);
  const at = new Map(prob.probes.map((p) => [p.id, p.at]));
  const hDim = flatDim(prob.input);
  const live = prob.candidates.flatMap((c) => {
    const probe = at.get(c.probe)!;
    const local = { at: minus(c.locus.at, probe), dirs: c.locus.dirs };
    const within = intersectFlats(prob.input, local, EPS);
    const own = within && (c.span ? nearestInSpanOf(local, base, c.span, { within }) : nearestOnFlat(within, base));
    return own && (c.required || distance(own, base) * zoom <= c.reachPx) ? [{ c, probe, within: within! }] : [];
  });
  let best = { required: false, targetCodim: 0, codim: 0, px: 0 };
  for (let bits = 1; bits < 1 << live.length; bits++) {
    const set = live.filter((_, i) => bits & (1 << i));
    const meet = (of: typeof live): Flat | null => of.reduce<Flat | null>((f, l) => f && intersectFlats(f, l.within, EPS), prob.input);
    const flat = meet(set), targets = meet(set.filter((l) => l.c.tier === 'target'));
    if (!flat || !targets) continue;
    const delta = nearestOnFlat(flat, base), reachAt = nearestOnFlat(targets, base);
    const moves = set.map((l) => ({ c: l.c, px: distance(l.c.tier === 'target' ? reachAt : delta, base) * zoom }));
    if (moves.some(({ c, px }) => !c.required && px > c.reachPx)) continue;
    const offSpan = ({ c, probe }: (typeof live)[number]) => {
      const world = plus(probe, delta);
      return c.span && distance(nearestInSpan(c.locus, world, c.span), nearestOnFlat(c.locus, world)) > EPS;
    };
    if (set.some(offSpan)) continue;
    const found = {
      required: set.some((l) => l.c.required), targetCodim: hDim - flatDim(targets), codim: hDim - flatDim(flat),
      px: Math.max(...moves.map((v) => v.px)),
    };
    const order = Number(found.required) - Number(best.required) || found.targetCodim - best.targetCodim
      || found.codim - best.codim || best.px - found.px;
    if (order > 0) best = found;
  }
  return best;
}

const locus = fc.oneof(
  fc.tuple(eighth(12), eighth(12)).map(([x, y]) => ({ locus: { at: [x, y], dirs: [] } as Flat })),
  fc.tuple(eighth(12), eighth(12), fc.constantFrom([1, 0], [0, 1], [1, 1], [2, -1]), fc.option(fc.tuple(eighth(8), eighth(8)), { nil: undefined }))
    .map(([x, y, dir, ends]) => ({
      locus: { at: [x, y], dirs: [dir] } as Flat,
      ...(ends ? { span: [[Math.min(...ends), Math.max(...ends)] as const] } : {}),
    })),
);
const problem = fc.record({
  q: fc.tuple(eighth(6), eighth(6)), delta0: fc.tuple(eighth(12), eighth(12)),
  input: fc.constantFrom<Flat>(
    { at: [0, 0], dirs: [[1, 0], [0, 1]] }, { at: [0, 0], dirs: [[1, 0], [0, 1]] }, { at: [0, 0], dirs: [[1, 1]] },
  ),
  zoom: fc.constantFrom(0.5, 1, 2),
  candidates: fc.array(fc.tuple(locus, fc.record({
    probe: fc.constantFrom('p', 'q'), tier: fc.constantFrom('target' as const, 'fallback' as const),
    reachPx: fc.constantFrom(4, 8, 16, Infinity), required: fc.constantFrom(false, false, false, true),
  })), { maxLength: 6 }),
}).map(({ q, delta0, input, zoom, candidates }): SnapProblem<null> => ({
  probes: [{ id: 'p', at: [0, 0], role: 'origin' }, { id: 'q', at: q, role: 'box' }], input, delta0,
  toScreen: (w) => w.map((v) => v * zoom),
  candidates: candidates.map(([where, c], order): SnapCandidate<null> => ({ ...where, ...c, source: 's', order })),
}));

describe('resolveSnap against every combination', () => {
  it('ranks its answer as high as the best of them, bounded loci included', async () => {
    const tally = { spanned: 0, pinned: 0 };
    await fc.assert(fc.property(problem, (prob) => {
      const got = resolveSnap(prob);
      const want = bestOfAll(prob);
      const base = nearestOnFlat(prob.input, prob.delta0);
      const zoom = prob.toScreen([1, 0])[0]!;
      const targets = got.members.filter((c) => c.tier === 'target');
      const at = new Map(prob.probes.map((p) => [p.id, p.at]));
      const pinned = (of: readonly SnapCandidate<null>[]) => of.reduce<Flat>((f, c) =>
        intersectFlats(f, { at: minus(c.locus.at, at.get(c.probe)!), dirs: c.locus.dirs }, EPS)!, prob.input);
      const reachAt = nearestOnFlat(pinned(targets), base);
      const px = Math.max(0, ...got.members.map((c) => distance(c.tier === 'target' ? reachAt : got.delta, base) * zoom));
      expect({ targetCodim: flatDim(prob.input) - flatDim(pinned(targets)), codim: got.codim })
        .toEqual({ targetCodim: want.targetCodim, codim: want.codim });
      expect(px).toBeCloseTo(want.px, 6);
      expect(got.members.filter((c) => c.reachPx < Infinity && !got.satisfied.includes(c))).toEqual([]);
      if (got.members.some((c) => c.span)) tally.spanned++;
      if (got.codim === 2) tally.pinned++;
    }), RUNS);
    expect(tally.spanned).toBeGreaterThan(RUNS.numRuns / 10);
    expect(tally.pinned).toBeGreaterThan(RUNS.numRuns / 10);
  }, TIMEOUT);
});

describe('resolveSnap in perspective', () => {
  const toScreen = ([x, y, z]: Vec): Vec => (z! > 0 ? [(100 * x!) / z!, (100 * y!) / z!] : [NaN, NaN]);
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const start = fc.tuple(eighth(4), eighth(4), fc.integer({ min: 8, max: 56 }).map((v) => v / 8));
  const planted = fc.record({
    probes: fc.array(start, { minLength: 2, maxLength: 3 }), move: fc.tuple(eighth(1), eighth(1), eighth(0.5)),
    exact: fc.boolean(),
    normals: fc.shuffledSubarray([0, 1, 2], { minLength: 2, maxLength: 2 }),
  });

  it('meets planes that some one move meets with every probe in its reach', async () => {
    await fc.assert(fc.property(planted, ({ probes, move, normals, exact }) => {
      const candidates = normals.map((n, i): SnapCandidate<null> => {
        const at = plus(probes[i]!, move);
        return {
          probe: `p${i}`, locus: { at, dirs: axes.filter((_, k) => k !== n) }, source: 's', order: i, tier: 'target',
          reachPx: distance(toScreen(at), toScreen(probes[i]!)) * (exact ? 1 : 1.01) + (exact ? 0 : 0.1),
        };
      });
      const got = resolveSnap({
        probes: probes.map((at, i) => ({ id: `p${i}`, at, role: 'box' as const })), input: { at: [0, 0, 0], dirs: axes },
        delta0: [0, 0, 0], candidates, toScreen,
      });
      expect(new Set(got.members)).toEqual(new Set(candidates));
      expect(new Set(got.satisfied)).toEqual(new Set(candidates));
      expect(got.codim).toBe(2);
    }), RUNS);
  }, TIMEOUT);
});

/** The nearest point with each coordinate free or at either bound, over every such choice. */
function nearestByEveryCase(f: Flat, p: Vec, span: Span): number {
  let best = Infinity;
  for (let code = 0; code < 3 ** f.dirs.length; code++) {
    const pick = f.dirs.map((_, j) => Math.floor(code / 3 ** j) % 3);
    const u = pick.map((c, j) => (c === 0 ? 0 : span[j]![c - 1]!));
    const at = (v: readonly number[]) => f.at.map((x, i) => f.dirs.reduce((s, d, j) => s + v[j]! * d[i]!, x));
    const free = [...pick.keys()].filter((j) => pick[j] === 0);
    minNormSolve(free.map((j) => f.dirs[j]!), minus(p, at(u)), 1e-12).forEach((x, n) => { u[free[n]!] = x; });
    if (free.every((j) => u[j]! >= span[j]![0] && u[j]! <= span[j]![1])) best = Math.min(best, distance(at(u), p));
  }
  return best;
}

describe('nearestInSpan against every choice of bounds', () => {
  const vec3 = fc.tuple(eighth(6), eighth(6), eighth(6));
  const dir = fc.oneof(fc.tuple(...[0, 1, 2].map(() => fc.integer({ min: -2, max: 2 }))), fc.constantFrom([1, 0, 0], [1, 1, 0]));

  const ordinary = fc.array(fc.tuple(dir, eighth(3), eighth(3)), { minLength: 1, maxLength: 5 });
  const shallow = fc.tuple(
    fc.tuple(fc.constant([1, 0, 0]), fc.integer({ min: -1_000_000, max: 0 }), fc.constant(0)),
    fc.tuple(fc.constant([1, 5e-7, 0]), fc.constant(0), fc.integer({ min: 0, max: 1_000_000 })),
  );

  it('is as near', async () => {
    await fc.assert(fc.property(vec3, vec3, fc.oneof(ordinary, shallow), (at, p, sides) => {
      const f = { at, dirs: sides.map(([d]) => d) };
      const span = sides.map(([, a, b]) => [Math.min(a, b), Math.max(a, b)] as const);
      expect(distance(nearestInSpan(f, p, span), p)).toBeCloseTo(nearestByEveryCase(f, p, span), 7);
    }), RUNS);
  }, TIMEOUT);
});

it('finds a clipped perspective line at least as close as its sampled visible part', async () => {
  const line = fc.tuple(eighth(5), eighth(5), eighth(5), eighth(5), fc.integer({ min: 5, max: 200 }), eighth(0.5));
  await fc.assert(fc.property(line, ([x, y, dx, dy, focal, clip]) => {
    const toScreen = ([wx, wy, z]: Vec): Vec => z >= 0.125 + Math.abs(clip) ? [focal * wx / z, focal * wy / z] : [NaN, NaN];
    const f = { at: [x, y, -1], dirs: [[dx, dy, 1]] };
    const probe = [0, 0, 1];
    const metric = screenMetric(toScreen, probe);
    const draw = (delta: Vec) => Math.hypot(...toScreen(plus(probe, delta)));
    let sampled = Infinity;
    for (let i = 0; i <= 512; i++) {
      const t = i * 12 / 512;
      const gap = draw([x + dx * t, y + dy * t, t - 1]);
      if (gap < sampled) sampled = gap;
    }
    const near = metric.nearInSpan(f, [[0, 12]], f, [0, 0, 0], [probe], EPS)!;
    expect(draw(near)).toBeLessThanOrEqual(sampled + 1e-6);
  }), RUNS);
}, TIMEOUT);
