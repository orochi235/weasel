import { describe, expect, it } from 'vitest';
import { cubicPointAt, type Point } from './cubicMath';
import { cubicWithin, packRun } from './fitHandles';

const pt = (x: number, y: number): Point => ({ x, y });

describe('cubicWithin', () => {
  it('holds a run that doubles back along the cubic', () => {
    const run = packRun([pt(0, 0), pt(8, 0.2), pt(2, 0.2), pt(10, 0)]);
    expect(cubicWithin(run, pt(0, 0), pt(10 / 3, 0), pt(20 / 3, 0), pt(10, 0), 0.5)).toBe(true);
    expect(cubicWithin(run, pt(0, 0), pt(10 / 3, 0), pt(20 / 3, 0), pt(10, 0), 0.15)).toBe(false);
  });

  it('tells a run that laps a loop twice from a cubic that laps it once', () => {
    const [a, cp1, cp2] = [pt(0, 0), pt(40, 40), pt(-40, 40)];
    const lap = Array.from({ length: 65 }, (_, k) => cubicPointAt(a, cp1, cp2, a, k / 64));
    expect(cubicWithin(packRun(lap), a, cp1, cp2, a, 0.5)).toBe(true);
    expect(cubicWithin(packRun([...lap, ...lap.slice(1)]), a, cp1, cp2, a, 0.5)).toBe(false);
  });
});
