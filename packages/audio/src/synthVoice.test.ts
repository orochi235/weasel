import { describe, expect, it } from 'vitest';
import { checkShaping } from './synthVoice';
import type { VoiceFilter } from './types';

describe('checkShaping', () => {
  it('refuses a filter with no frequency at the call', () => {
    expect(() => checkShaping({ filter: { type: 'highpass', Q: 4 } as VoiceFilter })).toThrow(RangeError);
    expect(() => checkShaping({ filter: { type: 'highpass', frequency: 200 } })).not.toThrow();
  });
});
