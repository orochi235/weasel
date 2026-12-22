import { expect, it, vi } from 'vitest';
import { barS } from './foldCases';
import * as injective from './injective';
import { pinWarpSolve } from './pinWarp';

it('starts a changed objective with fresh curvature history', () => {
  const round = injective.untangleRound;
  const objectives = new WeakMap<object, number>();
  let changed = 0;
  const spy = vi.spyOn(injective, 'untangleRound').mockImplementation((piece, pos, eps, energy, memory) => {
    const last = objectives.get(piece);
    if (last !== undefined && last !== eps) {
      changed++;
      expect(memory.lastGrad).toBeNull();
      expect(memory.count).toBe(0);
    }
    objectives.set(piece, eps);
    return round(piece, pos, eps, energy, memory);
  });
  try {
    pinWarpSolve(barS.shape, barS.pins);
    expect(changed).toBeGreaterThan(0);
  } finally {
    spy.mockRestore();
  }
});
