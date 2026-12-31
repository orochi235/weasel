import { describe, expect, it } from 'vitest';
import { blur, vignette } from './builtins';
import { effectInputReach, effectsReach } from './types';

describe('effectsReach', () => {
  it('adds up each pass, a blur reaching its radius per pass, rounded up', () => {
    expect(effectsReach(blur({ radius: 2.5 }))).toBe(6);
    expect(effectsReach([])).toBe(0);
  });

  it('keeps a finite input margin when a local pass fills the window', () => {
    const effects = [...blur({ radius: 2 }), ...vignette({ amount: 0.5 })];
    expect(effectInputReach(effects)).toBe(4);
    expect(effectsReach(effects)).toBe(Infinity);
  });
});
