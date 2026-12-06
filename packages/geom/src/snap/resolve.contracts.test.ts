/** `resolveSnap` held to what `docs/snapping.md` promises of spans, the pool, fallbacks, and required candidates. */
import { describe, it, expect } from 'vitest';
import { resolveSnap, type Flat, type SnapCandidate, type SnapProblem, type Vec } from '../nd';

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
