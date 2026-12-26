import { expect, test } from 'vitest';
import type { AlongBox } from './alongBox';
import { stackAlong } from './stackAlong';

const GAP = 4;
/** A box centered at `(x, y)` whose rows step down the normal at `deg` from straight down. */
const box = (x: number, y: number, { deg = 0, width = 20, height = 12 } = {}): AlongBox => {
  const a = (deg * Math.PI) / 180;
  return { x, y, nx: -Math.sin(a), ny: Math.cos(a), width, height };
};

test('readouts far apart share the first row', () => {
  expect(stackAlong([box(0, 100), box(100, 100)], GAP)).toEqual([0, 0]);
});

test('two readouts that meet at the seam of a ring step apart, however far apart they lie along the run', () => {
  expect(stackAlong([box(0, 110), box(0, 110)], GAP)).toEqual([0, 12 + GAP]);
});

test('readouts across the gap of a nearly closed arc, 10 px apart on screen, step apart', () => {
  expect(stackAlong([box(-5, 110, { deg: 2.5 }), box(5, 110, { deg: -2.5 })], GAP)).toEqual([0, 12 + GAP]);
});

test('a row is as tall as its tallest readout, so a readout of two lines pushes the next row past both', () => {
  const tall = { height: 24 };
  expect(stackAlong([box(0, 100, tall), box(0, 100, tall)], GAP)).toEqual([0, 24 + GAP]);
  expect(stackAlong([box(0, 100, tall), box(0, 100), box(0, 100)], GAP)).toEqual([0, 24 + GAP, 24 + GAP + 12 + GAP]);
});

test('a readout takes the first row it clears, above a fuller one', () => {
  expect(stackAlong([box(0, 100), box(10, 100), box(60, 100)], GAP)).toEqual([0, 12 + GAP, 0]);
});

test('a readout dropped into a new row is checked there too, where converging normals carry it back over another', () => {
  // The two ends of a small top semicircle, their normals pointing at each other, 8 px apart: one row down puts the
  // second 8 px past the first on its other side, so it takes the row after.
  expect(stackAlong([box(-4, 0, { deg: -90 }), box(4, 0, { deg: 90 })], GAP)).toEqual([0, 2 * (12 + GAP)]);
});

test('a tall readout placed last leaves the ones it moves down clear of the rest', () => {
  // Two rightward runs 40 px apart: the second readout steps down past the first, and the row it takes moves when the
  // last readout, far to the side, makes the first row 36 px tall.
  const boxes = [box(0, 0, { height: 10 }), box(0, 40, { height: 10 }), box(0, 0, { height: 10 }), box(500, 0, { height: 36 })];
  const [, , drop] = stackAlong(boxes, GAP);
  expect(Math.abs(drop! - 40)).toBeGreaterThanOrEqual(10);
});

test('a readout steps down past a fixed box it would overlap, and stays where it only touches one', () => {
  expect(stackAlong([box(0, 100)], GAP, [box(10, 95)])).toEqual([12 + GAP]);
  expect(stackAlong([box(0, 100)], GAP, [box(10, 88)])).toEqual([0]);
});

test("each readout stays off its own fixed boxes and may lie over another readout's", () => {
  const thumbs = [box(0, 95), box(100, 95)];
  // Each is clear of the thumb it belongs to, and the other's would cover it.
  const others = (i: number) => thumbs.filter((_, j) => j !== i);
  expect(stackAlong([box(0, 100), box(100, 100)], GAP, others)).toEqual([0, 0]);
  expect(stackAlong([box(0, 100), box(100, 100)], GAP, (i) => [thumbs[i]!])).toEqual([12 + GAP, 12 + GAP]);
});
