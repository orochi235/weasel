import { describe, expect, it } from 'vitest';
import { resolvePartials } from './synthVoice';

describe('resolvePartials', () => {
  it('normalizes by their ratios even when the gains sum past the double range', () => {
    const partials = resolvePartials({ partials: [{ ratio: 1, gain: 1e308 }, { ratio: 2, gain: -1e308 }] });
    expect(partials.map((p) => p.gain)).toEqual([0.5, -0.5]);
  });
});
