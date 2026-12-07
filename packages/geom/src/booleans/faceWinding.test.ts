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
    const winding = cycleWindings(a, c, runs, 1);
    const inside = c.cycleOf[0]!;
    expect(winding[inside]).toBe(65_536);
  });
});
