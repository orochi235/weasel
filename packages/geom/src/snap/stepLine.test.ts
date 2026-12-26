import { describe, expect, it } from 'vitest';
import { stepLine } from './stepLine';

const AXES = [[1, 0], [0, 1]] as const;

describe('stepLine', () => {
  it('holds the direction to the nearest multiple of the step', () => {
    const line = stepLine([0, 0], [10, 1], AXES, Math.PI / 4);
    expect(line.dirs[0]![0]).toBeCloseTo(1);
    expect(line.dirs[0]![1]).toBeCloseTo(0);
  });

  it.each([[10, 1, 1, 0], [1, 10, 0, 1], [-10, 1, -1, 0], [1, -10, 0, -1]])('runs exactly along the basis at a quarter turn, toward (%s, %s)', (x, y, u, v) => {
    const [dir] = stepLine([0, 0], [x, y], AXES, Math.PI / 4).dirs;
    expect(dir![0]! + 0).toBe(u);
    expect(dir![1]! + 0).toBe(v);
  });

  it.each([0, -0])('throws for a step of %s, which has no multiples', (step) => {
    expect(() => stepLine([0, 0], [10, 1], AXES, step)).toThrow(RangeError);
  });
});
