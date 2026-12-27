/** `resolveSnap` held to what `docs/snapping.md` promises of spans, the pool, fallbacks, and required candidates. */
import { describe, it, expect } from 'vitest';
import { resolveSnap, type Flat, type SnapCandidate, type SnapProblem, type Vec } from '../nd';
import { pool } from './resolve';

const plane2: Flat = { at: [0, 0], dirs: [[1, 0], [0, 1]] };
const origin = { id: 'o', at: [0, 0], role: 'origin' as const };
const vline = (x: number): Flat => ({ at: [x, 0], dirs: [[0, 1]] });
const hline = (y: number): Flat => ({ at: [0, y], dirs: [[1, 0]] });
const point = (x: number, y: number): Flat => ({ at: [x, y], dirs: [] });

let nextOrder = 0;
function cand(locus: Flat, extra: Partial<SnapCandidate<string>> = {}): SnapCandidate<string> {
  return { probe: 'o', locus, source: 'test', order: nextOrder++, tier: 'target', reachPx: 8, ...extra };
}

function problem(candidates: SnapCandidate<string>[], p: Partial<SnapProblem<string>> = {}): SnapProblem<string> {
  return { probes: [origin], input: plane2, delta0: [0, 0], candidates, toScreen: (w: Vec) => w, ...p };
}

function expectVecClose(a: Vec, b: Vec, digits = 9) {
  expect(a.length).toBe(b.length);
  for (let i = 0; i < a.length; i++) expect(a[i]).toBeCloseTo(b[i]!, digits);
}

describe('a span', () => {
  it('holds its tolerance in world units, however long the locus direction', () => {
    const long = cand({ at: [0, 0], dirs: [[1e8, 0]] }, { span: [[0, 1]] });
    const r = resolveSnap(problem([long], { delta0: [1e8 + 50, 1] }));
    expect(r.members).toEqual([]);
    expectVecClose(r.delta, [1e8 + 50, 1]);
  });
});

describe('a segment and the guide that brings the move back onto it', () => {
  it('combine whichever lies nearer', () => {
    // From (10.1, 4.9) the segment's end is nearer than the guide, and the segment's own line is met past that end.
    const seg = () => cand(hline(5), { span: [[0, 10]] });
    const guide = () => cand(vline(9));
    for (const candidates of [[seg(), guide()], [guide(), seg()]]) {
      const r = resolveSnap(problem(candidates, { delta0: [10.1, 4.9] }));
      expectVecClose(r.delta, [9, 5]);
      expect(new Set(r.members)).toEqual(new Set(candidates));
    }
  });
});

describe('the pool', () => {
  it('keeps poolSize ordinary candidates beside the required ones', () => {
    const required = cand(vline(0), { required: true });
    const ordinary = cand(hline(1));
    const r = resolveSnap(problem([required, ordinary], { poolSize: 1 }));
    expectVecClose(r.delta, [0, 1]);
    expect(r.codim).toBe(2);
  });
});

describe('the pool, by tier', () => {
  it('keeps a target however many nearer fallbacks there are, and a fallback however many nearer targets', () => {
    const grid = Array.from({ length: 24 }, (_, i) => cand(vline(0.5 + i * 0.01), { tier: 'fallback' }));
    const anchor = cand(point(3, 0));
    expect(resolveSnap(problem([...grid, anchor])).members).toEqual([anchor]);

    const guides = Array.from({ length: 24 }, (_, i) => cand(vline(0.5 + i * 0.01)));
    const row = cand(hline(3), { tier: 'fallback' });
    expectVecClose(resolveSnap(problem([...guides, row])).delta, [0.5, 3]);
  });
});

describe('a large pool', () => {
  it('takes more candidates for one probe than a call can take arguments', () => {
    const c = cand(point(1, 0));
    const live = Array.from({ length: 500_000 }, (_, i) => ({ c, probe: [0, 0], own: c.locus, within: c.locus, px: i }));
    expect(pool(live, live.length)).toHaveLength(live.length);
  });
});

describe('a fallback', () => {
  it('never takes an axis a target in reach claims, though alone it pins more', () => {
    const target = cand(vline(1));
    const gridPoint = cand(point(2, 0), { tier: 'fallback', reachPx: Infinity });
    const r = resolveSnap(problem([target, gridPoint]));
    expectVecClose(r.delta, [1, 0]);
    expect(r.members).toEqual([target]);
  });
});

describe('a required candidate', () => {
  it('stays a member when an ordinary one on it implies it', () => {
    const required = cand(vline(0), { required: true });
    const onIt = cand(point(0, 1));
    const r = resolveSnap(problem([required, onIt]));
    expectVecClose(r.delta, [0, 1]);
    expect(r.codim).toBe(2);
    expect(new Set(r.members)).toEqual(new Set([required, onIt]));
  });

  it('joins a point that already meets it', () => {
    const target = cand(point(0, 1));
    for (const tier of ['fallback', 'target'] as const) {
      const line = cand(vline(0), { required: true, tier });
      const r = resolveSnap(problem([target, line]));
      expectVecClose(r.delta, [0, 1]);
      expect(new Set(r.members)).toEqual(new Set([target, line]));
    }
    const same = cand(point(0, 1), { required: true, tier: 'fallback' });
    const r = resolveSnap(problem([target, same]));
    expectVecClose(r.delta, [0, 1]);
    expect(new Set(r.members)).toEqual(new Set([target, same]));
  });

  it('is a member when the input already lies on it', () => {
    const onInput = cand(hline(0), { required: true });
    const r = resolveSnap(problem([onInput], { input: hline(0), delta0: [3, 0] }));
    expectVecClose(r.delta, [3, 0]);
    expect(r.members).toEqual([onInput]);
    expect(r.satisfied).toEqual([onInput]);
  });
});

describe('satisfied', () => {

  it('measures an incidental target\'s reach on its own locus, not where the other targets alone land', () => {
    const x = cand(vline(1));
    const gridY = cand(hline(5), { tier: 'fallback', reachPx: Infinity });
    const farY = cand(hline(5), { reachPx: 2 });
    const r = resolveSnap(problem([x, gridY, farY]));
    expectVecClose(r.delta, [1, 5]);
    expect(r.satisfied).not.toContain(farY);
    expect(r.satisfied).toContain(x);
  });
});

describe('the tolerance', () => {
  it('holds a member to its own locus, not to where the input shifted it', () => {
    // The point is 0.8 from the line once the ground takes that to z = 0, and 1.13 from the line itself.
    const near = cand({ at: [0.8, 10, 0], dirs: [] });
    const line = cand({ at: [0, 0, 0.8], dirs: [[0, 1, 0]] }, { required: true });
    const r = resolveSnap(problem([near, line], {
      probes: [{ id: 'o', at: [0, 0, 0], role: 'origin' }], tolerance: 1,
      input: { at: [0, 0, 0], dirs: [[1, 0, 0], [0, 1, 0]] }, delta0: [0.8, 10, 0],
    }));
    expect(r.members).toEqual([line]);
    expect(r.satisfied).toContain(line);
  });
});
