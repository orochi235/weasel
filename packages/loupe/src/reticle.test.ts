import { describe, expect, it } from 'vitest';
import { boxAround, leaderBetween, type LoupeOutline, outlinesOverlap, patchAt } from './reticle';

const disc = (x: number, y: number, r: number) => ({
  box: boxAround({ x, y }, r * 2, r * 2),
  shape: 'circle' as const,
});

describe('leaderBetween', () => {
  it('runs between the two rims along the line joining the centers', () => {
    expect(leaderBetween(disc(0, 0, 10), disc(100, 0, 5))).toEqual({
      from: { x: 10, y: 0 },
      to: { x: 95, y: 0 },
    });
  });

  it('is null while the outlines touch or overlap', () => {
    expect(leaderBetween(disc(0, 0, 10), disc(15, 0, 5))).toBeNull();
    const square = { box: { x: 0, y: 0, width: 40, height: 40 }, shape: 'square' as const };
    const corner = { box: { x: 39, y: 39, width: 10, height: 10 }, shape: 'square' as const };
    expect(leaderBetween(square, corner)).toBeNull();
    expect(leaderBetween(outline('square', 0, 0, 100), disc(48, 58, 10))).toBeNull();
  });
});

const outline = (shape: LoupeOutline['shape'], x: number, y: number, w: number, h = w): LoupeOutline => ({
  box: boxAround({ x, y }, w, h), shape,
});

describe('outlinesOverlap', () => {
  it.each<[string, LoupeOutline, LoupeOutline, boolean]>([
    ['circles touching at one point', disc(0, 0, 10), disc(12, 16, 10), true],
    ['circles just apart', disc(0, 0, 10), disc(12.01, 16, 10), false],
    ['a circle over a square\'s corner', outline('square', 0, 0, 100), disc(48, 58, 10), true],
    ['a circle past a square\'s corner, within its box', outline('square', 0, 0, 100), disc(58, 58, 10), false],
    ['a circle inside a square', outline('square', 0, 0, 100), disc(20, 20, 5), true],
    ['a square inside a circle', outline('square', 5, 5, 4), disc(0, 0, 50), true],
    ['a circle inside an ellipse', outline('circle', 0, 0, 200, 60), disc(60, 5, 3), true],
    ['crossing ellipses, each center outside the other', outline('circle', 0, 0, 100, 10), outline('circle', 45, 20, 10, 60), true],
    ['a long ellipse passing a tall one', outline('circle', 0, 0, 100, 10), outline('circle', 45, 40, 10, 60), false],
  ])('%s, whichever comes first', (_, a, b, want) => {
    expect(outlinesOverlap(a, b)).toBe(want);
    expect(outlinesOverlap(b, a)).toBe(want);
  });
});

describe('patchAt', () => {
  it('is the lens box shrunk by the factor, centered on the point', () => {
    expect(patchAt({ x: 0, y: 0, width: 160, height: 80 }, 4, { x: 10, y: 10 })).toEqual({
      x: -10,
      y: 0,
      width: 40,
      height: 20,
    });
  });
});

it.each(['circle', 'square'] as const)('finds the rim of a zero-width %s along its remaining axis', (shape) => {
  const lens = { shape, box: boxAround({ x: 0, y: 0 }, 0, 20) };
  expect(leaderBetween(lens, disc(0, 100, 5))).toEqual({
    from: { x: 0, y: 10 },
    to: { x: 0, y: 95 },
  });
});
