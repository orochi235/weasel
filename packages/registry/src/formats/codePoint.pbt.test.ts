import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { codePointFloor } from './codePoint';

describe('codePointFloor', () => {
  it('cuts a prefix whose code points begin the string\'s own, at most one unit short', async () => {
    await fc.assert(fc.property(fc.string({ unit: 'binary' }), fc.nat(), (s, n) => {
      const at = Math.min(n, s.length);
      const cut = codePointFloor(s, at);
      expect(at - cut).toBeGreaterThanOrEqual(0);
      expect(at - cut).toBeLessThanOrEqual(1);
      const head = [...s.slice(0, cut)];
      expect(head).toEqual([...s].slice(0, head.length));
    }));
  });
});
