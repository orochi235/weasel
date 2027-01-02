import { expect, test } from 'vitest';
import { pathFromD, pathShape, trackRun, trackSlice, trimNumber } from '@weasel-js/geom';
import { bendAt, runStretchD } from './runBend';
import { baselineStation, textPathOf } from './runTextPath';

const shape = (d: string) => pathShape(pathFromD(d))!;

test.each(['ltr', 'rtl'] as const)('draws a sliced rule as separate strokes in %s reading order', (direction) => {
  const run = trackRun(trackSlice(shape('M0 0 H50 M100 0 H150'), 0.2, 0.8), 0, 1, { direction });
  const path = runStretchD(run, 0, run.length);
  expect(path.match(/M/g)).toHaveLength(2);
  expect(path).toContain(direction === 'ltr' ? 'L50,0 M100,0' : 'L100,0 M50,0');
});

test('a rule visits both shifted headings of an authored corner', () => {
  const run = trackRun(shape('M0 0 H5 L0 2'), 0, 1, { side: 'path' });
  const corner = run.corners![0]!;
  const path = runStretchD(run, 0, run.length, 2);
  expect(path).toContain('L5,-2');
  expect(path.match(/M/g)).toHaveLength(1);
  const { point, normal } = corner.after;
  expect(path).toContain(`L${trimNumber(point.x + 2 * normal.x, 2)},${trimNumber(point.y + 2 * normal.y, 2)}`);
});

test('does not bend across the gap between straight strokes', () => {
  const run = trackRun(shape('M0 0 H50 M100 40 H150'));
  for (const f of [0.495, 0.5, 0.505]) expect(bendAt(run, f)).toBe(0);
});

test('keeps the baseline projection and text advance on the drawn strokes', () => {
  const run = trackRun(shape('M0 0 H50 M100 40 H150'));
  const foot = baselineStation(run, { x: 76, y: 20 }, { center: 50, length: 30, past: 'hold' }, 'follow');
  expect(foot).toEqual({ f: 0.5, side: 'after' });
  const text = textPathOf(run, 45, 0, 'follow', (p) => p, 15, 10);
  expect(text.path.match(/M/g)).toHaveLength(2);
  expect(text.offset).toBeCloseTo(15);
});

test('follows breaks beyond the visible stretch of a run', () => {
  const run = trackRun(shape('M0 0 H50 M100 40 H150'), 0.1, 0.4);
  expect(runStretchD(run, run.length, run.length + 20)).toContain('L50,0 M100,40');
});
