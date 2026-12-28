import { describe, it, expect } from 'vitest';
import { linkFaces } from './arrangement';
import { cyclesOf, cycleWindings } from './faceCycles';

describe('cycleWindings', () => {
  it('counts a square run along 65,536 times as wound 65,536 deep', () => {
    const xs = [0, 10, 10, 0], ys = [0, 0, 10, 10];
    const origin = [0, 1, 1, 2, 2, 3, 3, 0];
    const a = { xs, ys, origin, next: linkFaces(xs, ys, origin) };
    const c = cyclesOf(a);
    const runs = [[0, 65_536], [0, 65_536], [0, 65_536], [0, 65_536]];
    const winding = cycleWindings(a, c, runs, (active) => active.get(0));
    const inside = c.cycleOf[0]!;
    expect(winding[inside]).toBe(65_536);
  });
});

it('keeps only the active source at each face of a disjoint grid', () => {
  const xs: number[] = [], ys: number[] = [], origin: number[] = [], runs: number[][] = [];
  for (let i = 0; i < 1600; i++) {
    const x = (i % 40) * 2, y = Math.floor(i / 40) * 2, v = xs.length;
    xs.push(x, x + 1, x + 1, x);
    ys.push(y, y, y + 1, y + 1);
    origin.push(v, v + 1, v + 1, v + 2, v + 2, v + 3, v + 3, v);
    for (let edge = 0; edge < 4; edge++) runs.push([i, 1]);
  }
  const a = { xs, ys, origin, next: linkFaces(xs, ys, origin) };
  const c = cyclesOf(a);
  const cover = cycleWindings(a, c, runs, (active) => [...active.keys()]);
  for (let i = 0; i < 1600; i++) {
    expect(cover[c.cycleOf[i * 8]]).toEqual([i]);
    expect(cover[c.cycleOf[i * 8 + 1]]).toEqual([]);
  }
});
