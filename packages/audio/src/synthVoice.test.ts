import { describe, expect, it } from 'vitest';
import { checkShaping, resolvePartials } from './synthVoice';
import type { VoiceFilter } from './types';

describe('resolvePartials', () => {
  it('normalizes by their ratios even when the gains sum past the double range', () => {
    const partials = resolvePartials({ partials: [{ ratio: 1, gain: 1e308 }, { ratio: 2, gain: -1e308 }] });
    expect(partials.map((p) => p.gain)).toEqual([0.5, -0.5]);
  });
});

describe('checkShaping', () => {
  it('refuses a filter with no frequency at the call', () => {
    expect(() => checkShaping({ filter: { type: 'highpass', Q: 4 } as VoiceFilter })).toThrow(RangeError);
    expect(() => checkShaping({ filter: { type: 'highpass', frequency: 200 } })).not.toThrow();
  });
});
