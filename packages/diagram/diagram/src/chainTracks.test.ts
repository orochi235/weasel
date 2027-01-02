import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { tracksOf, type SideRun } from './chainTracks';

const span = (r: SideRun): [number, number] => [Math.min(r.port, r.hung), Math.max(r.port, r.hung)];
const inside = (at: number, r: SideRun) => at > span(r)[0] && at < span(r)[1];
const overlap = (a: SideRun, b: SideRun) => Math.max(span(a)[0], span(b)[0]) < Math.min(span(a)[1], span(b)[1]);
/** Crossings between two runs on tracks of their own, `inner` nearer the line. */
const crossings = (inner: SideRun, outer: SideRun) => Number(inside(inner.hung, outer)) + Number(inside(outer.port, inner));

function check(runs: readonly SideRun[]) {
  const { tracks, count } = tracksOf(runs);
  let avoidable = 0;
  runs.forEach((a, i) => runs.slice(i + 1).forEach((b, k) => {
    const [s, t] = [tracks[i]!, tracks[i + 1 + k]!];
    if (!overlap(a, b)) return;
    expect(s, JSON.stringify(runs)).not.toBe(t);
    const drawn = s < t ? crossings(a, b) : crossings(b, a);
    avoidable += drawn - Math.min(crossings(a, b), crossings(b, a));
  }));
  expect(Math.max(0, ...tracks)).toBe(count);
  return avoidable;
}

describe('tracksOf', () => {
  it('turns the farther of two wires from one port nearer the line, whichever is declared first', () => {
    const near = { port: 0, hung: 100 };
    const far = { port: 0, hung: 200 };
    expect(tracksOf([near, far]).tracks).toEqual([2, 1]);
    expect(tracksOf([far, near]).tracks).toEqual([1, 2]);
  });

  it('gives two wires crossing over between the same nodes a track each', () => {
    expect(tracksOf([{ port: 20, hung: 80 }, { port: 80, hung: 20 }]).count).toBe(2);
  });

  it('shares tracks between the two halves of a fan', () => {
    const fan = [{ port: 40, hung: -100 }, { port: 45, hung: 0 }, { port: 50, hung: 100 }, { port: 55, hung: 200 }];
    expect(tracksOf(fan).tracks).toEqual([1, 2, 2, 1]);
  });

  it('overlaps no two runs on a track, and draws no avoidable crossing', async () => {
    const fan = fc.uniqueArray(fc.integer({ min: 0, max: 8 }), { minLength: 2, maxLength: 7 })
      .chain((hung) => fc.tuple(...hung.map((h) => fc.record({
        port: fc.integer({ min: 0, max: 8 }).map((p) => p * 10 + 5), hung: fc.constant(h * 10),
      }))));
    await fc.assert(fc.property(fan, (runs) => { expect(check(runs)).toBe(0); }), { numRuns: 500 });
  });
});
