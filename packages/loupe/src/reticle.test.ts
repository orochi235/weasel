import { describe, expect, it } from 'vitest';
import { boxAround, leaderBetween, patchAt } from './reticle';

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
