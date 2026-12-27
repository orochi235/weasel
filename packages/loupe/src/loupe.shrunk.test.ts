import { describe, expect, it, vi } from 'vitest';
import { createLoupeModel } from './model';

describe('shrunk from the loupe properties', () => {
  it('asks for no redraw when a factor write clamps to the factor it has', () => {
    const changed = vi.fn();
    const loupe = createLoupeModel({
      surface: { lens: () => null, inLens: () => false, covers: () => false, sample: () => null, hidden: () => false, gone: () => false, changed },
      minFactor: 0.5, maxFactor: 0.5,
    });
    expect(loupe.factor).toBe(0.5);
    loupe.setFactor(0);
    loupe.setFactor(1);
    expect(changed).not.toHaveBeenCalled();
  });
});
