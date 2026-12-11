import { describe, expect, it } from 'vitest';
import { smallCapsText } from './smallCaps';

describe('smallCapsText', () => {
  it('shrinks a combining mark with the letter it sits on', () => {
    const caps = smallCapsText('Café');
    expect(caps.text).toBe('CAFÉ');
    expect(caps.small).toEqual([false, true, true, true, true]);
  });
});
