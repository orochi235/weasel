import { describe, expect, it } from 'vitest';
import { createKeyClaims } from './keyClaims';

describe('createKeyClaims', () => {
  it('keeps a value claimed twice until both claims are released', () => {
    const claims = createKeyClaims<object>();
    const target = {};
    const first = claims.claim(target);
    const second = claims.claim(target);
    first();
    first();
    expect(claims.all.has(target)).toBe(true);
    second();
    expect(claims.all.has(target)).toBe(false);
  });
});
