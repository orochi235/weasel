import { describe, expect, it } from 'vitest';
import { MoveSampler } from './moveSampler';

describe('MoveSampler', () => {
  it("forgets a pointer's throttle once it is released or canceled", () => {
    for (const end of ['pointerup', 'pointercancel'] as const) {
      const moves = new MoveSampler('full', 16);
      moves.track('pointerdown', 7, 1);
      expect(moves.keeps(7, 0)).toBe(true);
      moves.track(end, 7, 0);
      expect(moves.keeps(7, 5)).toBe(true);
    }
  });

  it('forgets every pointer once cleared', () => {
    const moves = new MoveSampler('full', 16);
    moves.track('pointerdown', 3, 1);
    expect(moves.keeps(3, 0)).toBe(true);
    expect(moves.keeps(4, 0)).toBe(true);
    moves.clear();
    expect(moves.latest()).toBeUndefined();
    expect(moves.keeps(4, 5)).toBe(true);
  });
});
