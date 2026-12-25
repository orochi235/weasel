/** When `lerpPaint` finds the stops of a pair of ramps again. */
import { beforeEach, expect, it, vi } from 'vitest';
import { lerpPaint } from './lerpPaint';
import type { GradientPaint, GradStop } from './paint';
import { samplesUpTo } from './plainStops';

vi.mock('./plainStops', async (original) => {
  const plain = await original<typeof import('./plainStops')>();
  return { ...plain, samplesUpTo: vi.fn(plain.samplesUpTo) };
});

const built = vi.mocked(samplesUpTo);
beforeEach(() => { built.mockClear(); });

const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
const ramp = (interpolate: 'rgb' | 'oklch', stops: GradStop[]): GradientPaint =>
  ({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, interpolate, stops });
const pair = (n: number) => (['rgb', 'oklch'] as const).map((space) => ramp(space, [{ offset: 0, color: hex(n) }, { offset: 1, color: '#c08040' }]));
const pass = (first: number, count: number, t: number): void => {
  for (let n = first; n < first + count; n++) lerpPaint(pair(n)[0], pair(n)[1], t);
};

it('finds the stops of 100 unlike pairs once, however often a frame reads them all', () => {
  pass(0, 100, 0.25);
  expect(built.mock.calls.length).toBeGreaterThanOrEqual(200);
  built.mockClear();
  for (const t of [0.5, 0.75]) pass(0, 100, t);
  expect(built.mock.calls.length).toBe(0);
});

it('holds one pair of very many stops beside small ones, and finds none of them again', () => {
  const huge = (['rgb', 'oklch'] as const).map((space) => ramp(space, Array.from({ length: 300 }, (_, i) =>
    ({ offset: i / 299, color: i % 2 ? '#ffffff' : '#000000', ease: { steps: 120 } }))));
  const frame = (t: number): void => {
    lerpPaint(huge[0], huge[1], t);
    pass(1000, 100, t);
  };
  frame(0.25);
  built.mockClear();
  frame(0.5);
  frame(0.75);
  expect(built.mock.calls.length).toBe(0);
  expect((lerpPaint(huge[0], huge[1], 0.5) as GradientPaint).stops.length).toBeGreaterThan(50_000);
}, 30_000);
