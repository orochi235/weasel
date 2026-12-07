import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

describe('a plain spring', () => {
  it('refuses a preset that is not one of the named tunings, an inherited name included', () => {
    const { animator } = hosted();
    for (const preset of ['bouncy', 'constructor', 'toString']) {
      expect(() => animator.spring({ from: 0, to: 1, preset: preset as never, onTick: () => {} })).toThrow(/preset/);
    }
  });
});
