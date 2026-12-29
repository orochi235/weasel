import { describe, expect, it } from 'vitest';
import { screenMetric } from './screenMetric';
import type { Vec } from './flat';

/** Looking along +y, with nothing drawn nearer than 0.1. */
const toScreen = ([x, y, z]: Vec): Vec => (y! >= 0.1 ? [(100 * x!) / y!, (100 * z!) / y!] : [NaN, NaN]);
/** How far `delta` moves `probes` on screen, together. */
const moved = (probes: readonly Vec[], delta: Vec): number => Math.hypot(...probes.flatMap((p) => {
  const from = toScreen(p), to = toScreen(p.map((v, i) => v + delta[i]!));
  return to.map((v, i) => v - from[i]!);
}));

describe('the nearest move on screen where some of the flat is behind the camera', () => {
  it('is the visible end of a segment whose first solves both land behind', () => {
    const f = { at: [0, -3, 0], dirs: [[1, 1, 0]] };
    const got = screenMetric(toScreen, [0, 1, 0]).nearInSpan(f, [[1, 12]], f, [0, 0, 0], [[0, 1, 0]], 1e-6)!;
    [12, 9, 0].forEach((v, i) => { expect(got[i]).toBeCloseTo(v, 6); });
  });

  it('is found for two probes of which a step clips only one', () => {
    const probes = [[0, 1, 0], [0, 8, 0]];
    const f = { at: [0, -3, 0], dirs: [[1, 1, 0]] };
    let least = Infinity;
    for (let t = 1; t <= 12; t += 1e-3) {
      const d = moved(probes, [t, t - 3, 0]);
      if (d < least) least = d;
    }
    const got = screenMetric(toScreen, [0, 1, 0]).nearInSpan(f, [[1, 12]], f, [0, 0, 0], probes, 1e-6)!;
    expect(moved(probes, got)).toBeLessThan(least + 1e-3);
  });
});

it('finds the visible end of a span whose unconstrained screen projection is clipped', () => {
  const project = ([x, y, z]: Vec): Vec => z >= 0.1 ? [5 * x / z, 5 * y / z] : [NaN, NaN];
  const f = { at: [1, 0, -1], dirs: [[1, 0, 1]] };
  const move = screenMetric(project, [0, 0, 1]).nearInSpan(f, [[-1, 12]], f, [0, 0, 0], [[0, 0, 1]], 1e-6);
  expect(move).toEqual([13, 0, 11]);
});

it('includes a probe in the reach solve even when it starts exactly aligned', () => {
  const project = ([x, y, z]: Vec): Vec => [70 * x / z, 70 * y / z];
  const f = { at: [0, 0, 1], dirs: [[0, 1, 0]] };
  const probes = [[0, -276, 69], [0, 34, 34], [0, 0, 9]];
  const move = screenMetric(project, probes[0]!).nearInReach(f, f.at, [0, 0, 0], probes, [3.6, 3.6, 3.6]);
  expect(move[1]).toBeCloseTo(-0.5, 6);
});
