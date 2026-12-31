import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import { eighth, runs, tally, timeoutFor } from '../../pbt.fixture';
import type { SpacingGap } from '../types';
import { applyEdges, matchSpacing, measureGapSpans, measureGaps, spacingOffers } from './spacing';
import type { SpacingEdge } from './types';

const RUNS = runs(300);
const TIMEOUT = timeoutFor(300, 3);
type Axis = 'x' | 'y';
const EPS = 1e-6;

const lo = (b: Bounds, a: Axis) => (a === 'x' ? b.x : b.y);
const hi = (b: Bounds, a: Axis) => (a === 'x' ? b.x + b.width : b.y + b.height);
const cross = (a: Axis): Axis => (a === 'x' ? 'y' : 'x');

/** Boxes on a small eighth lattice, some of them lines, so they line up, abut, share rows, and tie often. */
const scattered = fc.array(
  fc.record({
    x: fc.integer({ min: 0, max: 6 }).map((n) => n * 20),
    y: fc.integer({ min: 0, max: 3 }).map((n) => n * 20),
    width: fc.constantFrom(0, 5, 10, 15, 20),
    height: fc.constantFrom(0, 5, 10, 15, 20),
  }),
  { maxLength: 4 },
);

/** Boxes in a run along `axis` from (`x`, `y`), a gap from a short list between each. */
const run = (axis: Axis) => fc.record({
  x: fc.integer({ min: 0, max: 8 }).map((n) => n * 10),
  y: fc.integer({ min: 0, max: 5 }).map((n) => n * 10),
  parts: fc.array(fc.record({ size: fc.integer({ min: 1, max: 3 }).map((n) => n * 5), gap: fc.constantFrom(5, 10, 15) }), { minLength: 2, maxLength: 4 }),
}).map(({ x, y, parts }) => {
  let at = axis === 'x' ? x : y;
  return parts.map(({ size, gap }): Bounds => {
    const b = axis === 'x' ? { x: at, y, width: size, height: 10 } : { x, y: at, width: 10, height: size };
    at += size + gap;
    return b;
  });
});

/** A row, a column, and a few boxes scattered over them, in no order. */
const layout = fc.tuple(run('x'), run('y'), scattered, fc.integer())
  .map(([row, col, rest, seed]) => [...row, ...col, ...rest].map((b, i) => ({ b, k: (i * 7919 + seed) % 17 })).sort((p, q) => p.k - q.k).map((e) => e.b));

/** Where two boxes share `axis`, by the rule `measureGaps` documents: some extent, or a line's point. */
function shared(a: Bounds, b: Bounds, axis: Axis): [number, number] | null {
  const min = Math.max(lo(a, axis), lo(b, axis));
  const max = Math.min(hi(a, axis), hi(b, axis));
  const line = lo(a, axis) === hi(a, axis) || lo(b, axis) === hi(b, axis);
  return max > min || (line && max === min) ? [min, max] : null;
}

/** Whether `t` stands in the strip `g` runs over, `across` the rows it is measured in. */
function inStrip(t: Bounds, g: SpacingGap, across: [number, number]): boolean {
  const strip: Bounds = g.axis === 'x'
    ? { x: g.min, width: g.max - g.min, y: across[0], height: across[1] - across[0] }
    : { y: g.min, height: g.max - g.min, x: across[0], width: across[1] - across[0] };
  return lo(t, g.axis) < g.max && hi(t, g.axis) > g.min && shared(t, strip, cross(g.axis)) !== null;
}

interface Found { gap: SpacingGap; across: [number, number] }

/** The gaps past `a`, from scratch: to every nearest box to its right that shares some of its cross range, one
 *  touching it included, kept where there is a gap and no third box stands in the strip between. */
function gapsAfter(a: Bounds, targets: readonly Bounds[], axis: Axis): Found[] {
  const right = targets.filter((t) => t !== a && lo(t, axis) >= hi(a, axis) && hi(t, axis) > lo(a, axis) && shared(a, t, cross(axis)));
  const nearest = Math.min(...right.map((t) => lo(t, axis)));
  return right.filter((t) => lo(t, axis) === nearest && nearest > hi(a, axis)).flatMap((b) => {
    const across = shared(a, b, cross(axis))!;
    const gap = { axis, min: hi(a, axis), max: nearest, at: (across[0] + across[1]) / 2 };
    return targets.some((t) => t !== a && t !== b && inStrip(t, gap, across)) ? [] : [{ gap, across }];
  });
}

/** `measureGaps` from scratch: every box's gaps on both sides, each gap once however many boxes give it, over the
 *  widest rows any do. */
function oracleSpans(targets: readonly Bounds[], axis: Axis): Found[] {
  const out = new Map<string, Found>();
  for (const f of targets.flatMap((a) => [...gapsAfter(a, targets, axis), ...gapsBefore(a, targets, axis)])) {
    const held = out.get(key(f.gap));
    if (!held || held.across[1] - held.across[0] < f.across[1] - f.across[0]) out.set(key(f.gap), f);
  }
  return [...out.values()];
}
const oracle = (targets: readonly Bounds[], axis: Axis): SpacingGap[] => oracleSpans(targets, axis).map((f) => f.gap);

/** The gaps on the near side: those on the far side of the layout seen in a mirror. */
function gapsBefore(a: Bounds, targets: readonly Bounds[], axis: Axis): Found[] {
  const flip = (b: Bounds): Bounds => (axis === 'x' ? { ...b, x: -hi(b, 'x') } : { ...b, y: -hi(b, 'y') });
  return gapsAfter(flip(a), targets.map(flip), axis).map(({ gap, across }) => ({ gap: { ...gap, min: -gap.max, max: -gap.min }, across }));
}

const key = (g: SpacingGap) => `${g.axis}:${g.min}:${g.max}:${g.at}`;
const sortedKeys = (gs: readonly SpacingGap[]) => gs.map(key).sort();

/** A layout, and a box dropped beside one of its boxes, a few units off one of its gaps' width from it, or anywhere. */
const scene = layout.chain((targets) => fc.record({
  targets: fc.constant(targets),
  b: fc.record({
    of: fc.integer({ min: 0, max: targets.length - 1 }),
    axis: fc.constantFrom<Axis>('x', 'y'),
    gap: fc.constantFrom(5, 10, 15, ...[...oracle(targets, 'x'), ...oracle(targets, 'y')].map((g) => g.max - g.min)),
    after: fc.boolean(),
    jitter: fc.integer({ min: -40, max: 40 }).map((n) => n / 8),
    across: fc.integer({ min: -40, max: 40 }).map((n) => n / 8),
    width: fc.integer({ min: 1, max: 4 }).map((n) => n * 5),
    height: fc.integer({ min: 1, max: 4 }).map((n) => n * 5),
    loose: fc.option(fc.record({ x: eighth(150), y: eighth(100) }), { freq: 5 }),
  }).map(({ of, axis, gap, after, jitter, across, width, height, loose }): Bounds => {
    if (loose) return { ...loose, width, height };
    const t = targets[of]!;
    const size = axis === 'x' ? width : height;
    const along = (after ? hi(t, axis) + gap : lo(t, axis) - gap - size) + jitter;
    const c = lo(t, cross(axis)) + across;
    return axis === 'x' ? { x: along, y: c, width, height } : { x: c, y: along, width, height };
  }),
}));

describe('equal spacing, property', () => {
  it('measureGaps finds the documented gaps, whatever order the boxes come in', async () => {
    const t = tally();
    await fc.assert(fc.property(layout, fc.constantFrom<Axis>('x', 'y'), fc.integer(), (boxes, axis, seed) => {
      const want = sortedKeys(oracle(boxes, axis));
      expect(sortedKeys(measureGaps(boxes, axis))).toEqual(want);
      const shuffled = [...boxes].sort((p, q) => ((boxes.indexOf(p) * 7919 + seed) % 13) - ((boxes.indexOf(q) * 7919 + seed) % 13));
      expect(sortedKeys(measureGaps(shuffled, axis))).toEqual(want);
      if (want.length > 0) t.count('gaps');
      if (want.length > 2) t.count('several');
    }), RUNS);
    t.atLeast('gaps', 100);
    t.atLeast('several', 20);
  }, TIMEOUT);

  it('a layout seen in a mirror has its gaps mirrored, on both axes', async () => {
    const t = tally();
    await fc.assert(fc.property(layout, fc.constantFrom<Axis>('x', 'y'), (boxes, flipped) => {
      const flip = (b: Bounds): Bounds => (flipped === 'x' ? { ...b, x: -hi(b, 'x') } : { ...b, y: -hi(b, 'y') });
      const mirrored = boxes.map(flip);
      for (const axis of ['x', 'y'] as const) {
        const back = measureGaps(mirrored, axis).map((g) => (g.axis === flipped
          ? { ...g, min: -g.max, max: -g.min }
          : { ...g, at: -g.at }));
        expect(sortedKeys(back)).toEqual(sortedKeys(measureGaps(boxes, axis)));
        if (back.length > 0) t.count(axis);
      }
    }), RUNS);
    t.atLeast('x', 50);
    t.atLeast('y', 50);
  }, TIMEOUT);

  it('a match never ends overlapping a target the box started clear of', async () => {
    const t = tally();
    const meets = (a: Bounds, r: Bounds) => (['x', 'y'] as const).every((axis) => lo(a, axis) < hi(r, axis) - EPS && hi(a, axis) > lo(r, axis) + EPS);
    await fc.assert(fc.property(scene, ({ b, targets }) => {
      const m = matchSpacing(b, targets, { x: 5, y: 5 });
      const final = applyEdges(b, m.dx, m.dy, { x: 'both', y: 'both' });
      for (const r of targets) if (!meets(b, r)) expect(meets(final, r), JSON.stringify({ b, final, r })).toBe(false);
      if (m.dx !== 0 && m.dy !== 0) t.count('both axes');
      if (m.dx !== 0 || m.dy !== 0) t.count('snapped');
    }), RUNS);
    t.atLeast('snapped', 30);
    t.atLeast('both axes', 3);
  }, TIMEOUT);

  it('a match moves the box no farther than the tolerance, and only the edges it may move', async () => {
    const t = tally();
    const edge = fc.constantFrom<SpacingEdge | null>('both', 'both', 'min', 'max', null);
    await fc.assert(fc.property(scene, fc.integer({ min: 0, max: 80 }).map((n) => n / 8), edge, edge, ({ b, targets }, tol, mx, my) => {
      const m = matchSpacing(b, targets, { x: tol, y: tol }, { x: mx, y: my });
      expect(Math.abs(m.dx)).toBeLessThanOrEqual(tol);
      expect(Math.abs(m.dy)).toBeLessThanOrEqual(tol);
      if (mx === null) expect(m.dx).toBe(0);
      if (my === null) expect(m.dy).toBe(0);
      t.count(m.gapsX.length + m.gapsY.length > 0 ? 'snapped' : 'nothing');
    }), RUNS);
    t.atLeast('snapped', 20);
    t.atLeast('nothing', 10);
  }, TIMEOUT);

  it('a translate snapped to a gap lands with that gap beside the box, and marks it', async () => {
    const t = tally();
    await fc.assert(fc.property(scene, ({ b, targets }) => {
      if (targets.some((t) => shared(t, b, 'x') && shared(t, b, 'y'))) t.count('overlapping');
      const m = matchSpacing(b, targets, { x: 5, y: 5 });
      const final = applyEdges(b, m.dx, m.dy, { x: 'both', y: 'both' });
      for (const [axis, gaps, other] of [['x', m.gapsX, m.dy], ['y', m.gapsY, m.dx]] as const) {
        if (gaps.length === 0) continue;
        if (other !== 0) t.count('both axes');
        t.count(`snapped ${axis}`);
        const size = gaps[0]!.max - gaps[0]!.min;
        for (const g of gaps) expect(Math.abs(g.max - g.min - size)).toBeLessThanOrEqual(4 * EPS);
        const touching = gaps.filter((g) => Math.abs(g.max - lo(final, axis)) < EPS || Math.abs(g.min - hi(final, axis)) < EPS);
        expect(touching.length, JSON.stringify({ final, gaps })).toBeGreaterThan(0);
      }
    }), RUNS);
    t.atLeast('snapped x', 15);
    t.atLeast('snapped y', 10);
    t.atLeast('both axes', 5);
    t.atLeast('overlapping', 5);
  }, TIMEOUT);

  it('offers every placement in reach that spaces the box equally, and no other', async () => {
    const t = tally();
    const REACH = 12;
    /** Every size the box, placed at `p`, spaces equally on a side that moved without running into a target. */
    const sizesAt = (b: Bounds, p: Bounds, axis: Axis, edge: SpacingEdge, targets: readonly Bounds[], refs: readonly Found[]): number[] => {
      const row = targets.filter((r) => shared(r, b, cross(axis)));
      const meets = (q: Bounds, r: Bounds) => lo(q, axis) < hi(r, axis) && hi(q, axis) > lo(r, axis);
      const deep = (q: Bounds, r: Bounds) => Math.min(hi(q, axis), hi(r, axis)) - Math.max(lo(q, axis), lo(r, axis));
      if (row.some((r) => meets(p, r) && !meets(b, r))) return [];
      const deeper = row.filter((r) => meets(p, r) && deep(p, r) > deep(b, r));
      const before = gapsBefore(p, targets, axis);
      const after = gapsAfter(p, targets, axis);
      const sides = [...(edge === 'max' ? [] : [[before, after]]), ...(edge === 'min' ? [] : [[after, before]])];
      const free = refs.filter((r) => !inStrip(b, r.gap, r.across) && !inStrip(p, r.gap, r.across));
      return sides.flatMap(([mine, other]) => mine!.filter(({ gap, across }) => {
        const band: Bounds = axis === 'x' ? { x: 0, width: 0, y: across[0], height: across[1] - across[0] } : { y: 0, height: 0, x: across[0], width: across[1] - across[0] };
        return !deeper.some((r) => shared(r, band, cross(axis)))
          && [...other!, ...free].some((o) => o.gap.max - o.gap.min === gap.max - gap.min && !mine!.some((m) => key(m.gap) === key(o.gap)));
      })).map(({ gap }) => gap.max - gap.min);
    };
    await fc.assert(fc.property(scene, fc.constantFrom<SpacingEdge>('both', 'min', 'max'), fc.constantFrom<Axis>('x', 'y'), ({ b, targets }, edge, axis) => {
      const refs = oracleSpans(targets, axis);
      const want = new Set<string>();
      for (let i = -REACH * 16; i <= REACH * 16; i++) {
        const d = i / 16;
        const p = applyEdges(b, axis === 'x' ? d : 0, axis === 'y' ? d : 0, { x: axis === 'x' ? edge : null, y: axis === 'y' ? edge : null });
        if (edge !== 'both' && hi(p, axis) <= lo(p, axis)) continue;
        for (const size of sizesAt(b, p, axis, edge, targets, refs)) want.add(`${d}:${size}`);
      }
      const got = new Set(spacingOffers(b, axis, edge, targets, measureGapSpans(targets, axis), REACH).map((o) => `${o.delta + 0}:${o.size}`));
      expect([...got].sort()).toEqual([...want].sort());
      if (want.size > 0) t.count(edge);
      if (want.size > 1) t.count('several');
    }), runs(1000));
    for (const e of ['both', 'min', 'max', 'several']) t.atLeast(e, 20);
  }, timeoutFor(1000, 20));

  it('translating the whole layout carries the match with it', async () => {
    const t = tally();
    await fc.assert(fc.property(scene, eighth(500), eighth(500), ({ b, targets }, sx, sy) => {
      const move = (r: Bounds): Bounds => ({ ...r, x: r.x + sx, y: r.y + sy });
      const a = matchSpacing(b, targets, { x: 8, y: 8 });
      const m = matchSpacing(move(b), targets.map(move), { x: 8, y: 8 });
      expect(m.dx).toBe(a.dx);
      expect(m.dy).toBe(a.dy);
      const shift = (g: SpacingGap): SpacingGap => g.axis === 'x'
        ? { ...g, min: g.min + sx, max: g.max + sx, at: g.at + sy }
        : { ...g, min: g.min + sy, max: g.max + sy, at: g.at + sx };
      expect(sortedKeys(m.gapsX)).toEqual(sortedKeys(a.gapsX.map(shift)));
      expect(sortedKeys(m.gapsY)).toEqual(sortedKeys(a.gapsY.map(shift)));
      if (a.gapsX.length + a.gapsY.length > 0) t.count('matched');
    }), RUNS);
    t.atLeast('matched', 50);
  }, TIMEOUT);

  it('measures a gap to each box tied for nearest, in either order (shrunk counterexample)', () => {
    // It measured the gap to whichever of the two came first.
    const a = { x: 0, y: 0, width: 10, height: 20 };
    const top = { x: 30, y: 0, width: 10, height: 5 };
    const bottom = { x: 30, y: 10, width: 10, height: 5 };
    const want = [{ axis: 'x', min: 10, max: 30, at: 2.5 }, { axis: 'x', min: 10, max: 30, at: 12.5 }];
    expect(measureGaps([a, top, bottom], 'x')).toEqual(want);
    expect(measureGaps([a, bottom, top], 'x')).toEqual(want);
  });

  it('marks the gap a snap reproduced beside the box, though its neighbor has a nearer one elsewhere (shrunk counterexample)', () => {
    // The left neighbor's nearest box to its right sits lower, so measuring from it never reached the box.
    const targets = [
      { x: 0, y: 40, width: 15, height: 5 }, { x: 70, y: 40, width: 10, height: 15 }, { x: 85, y: 50, width: 5, height: 10 },
    ];
    const m = matchSpacing({ x: 135, y: 35, width: 5, height: 10 }, targets, { x: 5, y: 5 }, { x: 'both', y: null });
    expect(m.dx).toBe(0);
    expect(m.gapsX.map((g) => [g.min, g.max])).toEqual([[15, 70], [80, 135]]);
  });

  it('drops an x snap a y snap carries out of its neighbor\'s row (shrunk counterexample)', () => {
    // The y snap moved the box to y 20, out of the row whose 15 gap set dx; it kept dx and marked 5..20.
    const targets = [
      { x: 20, y: 10, width: 5, height: 5 }, { x: 30, y: 0, width: 15, height: 5 },
      { x: 0, y: 10, width: 5, height: 5 }, { x: 0, y: 30, width: 20, height: 5 },
    ];
    const m = matchSpacing({ x: 44.875, y: 30, width: 1, height: 1 }, targets, { x: 10, y: 10 });
    expect(m.dx).toBe(0);
    expect(m.gapsX).toEqual([]);
    expect(m.dy).toBe(-10);
  });

  it('offers no placement across a gap an overlapping sibling blocks (shrunk counterexample)', () => {
    // The box sat inside 80,20..85,30, whose body stands in its 15 gap to the box at y 40.
    const targets = [{ x: 80, y: 40, width: 5, height: 5 }, { x: 80, y: 60, width: 5, height: 5 }, { x: 80, y: 20, width: 5, height: 10 }];
    const m = matchSpacing({ x: 80, y: 20, width: 5, height: 5 }, targets, { x: 4, y: 4 });
    expect(m.dy).toBe(0);
    expect(m.gapsY).toEqual([]);
  });
});

