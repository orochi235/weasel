import { describe, expect, it } from 'vitest';
import { pathFromD, pathShape, runPlaceAt, trackRun, type Point } from '@weasel-js/geom';
import { ruleLineD, ruleSideAt } from './TabRule';

const pointsOf = (d: string): Point[] => [...d.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
const nearest = (points: Point[], p: Point) => Math.min(...points.map((q) => Math.hypot(q.x - p.x, q.y - p.y)));

describe('the rule along an S-shaped run', () => {
  it('lies on the inside of each bend, as the tabs on it open', () => {
    const run = trackRun(pathShape(pathFromD('M 0 0 C 150 0 50 100 200 100'))!);
    const half = 10;
    expect(ruleSideAt(run, 0.15)).not.toBe(ruleSideAt(run, 0.85));
    const points = pointsOf(ruleLineD(run, half));
    for (const g of [0.15, 0.85]) {
      const inside = runPlaceAt(run, g * run.length, ruleSideAt(run, g) * half, 'follow').point;
      expect(nearest(points, inside)).toBeLessThan(3);
    }
  });
});

it('leaves the pen lift between disconnected straight segments empty', () => {
  const run = trackRun(pathShape(pathFromD('M 0 30 L 80 30 M 140 30 L 220 30')!)!);
  expect(ruleLineD(run, 10).match(/M/g)).toHaveLength(2);
});
