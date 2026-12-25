import { describe, expect, it } from 'vitest';
import { smallCapsText } from './smallCaps';

describe('smallCapsText', () => {
  it('shrinks a combining mark with the letter it sits on', () => {
    const caps = smallCapsText('Café');
    expect(caps.text).toBe('CAFÉ');
    expect(caps.small).toEqual([false, true, true, true, true]);
  });

  it('draws a Lithuanian i with dot above and acute as its uppercase, the dot dropped', () => {
    const caps = smallCapsText('i\u0307\u0301', undefined, 'lt');
    expect(caps.text).toBe('I\u0301');
    expect(caps.small).toEqual([true, true]);
    expect(caps.srcMap).toEqual({ length: 3, starts: [0, 2], ends: [2, 3] });
  });

  it('composes the dropped dot with an incoming source map', () => {
    const caps = smallCapsText('i\u0307\u0301', { length: 6, starts: [0, 2, 4], ends: [2, 4, 6] }, 'lt');
    expect(caps.text).toBe('I\u0301');
    expect(caps.srcMap).toEqual({ length: 6, starts: [0, 4], ends: [4, 6] });
  });
});
