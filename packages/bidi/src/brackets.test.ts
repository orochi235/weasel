import { describe, expect, it } from 'vitest';

import { canonicalBracket } from './brackets';
import { pairedBracket } from './tables';

describe('canonicalBracket', () => {
  it('maps U+3008/U+3009 onto their canonical equivalents U+2329/U+232A', () => {
    expect(canonicalBracket(0x3008)).toBe(0x2329);
    expect(canonicalBracket(0x3009)).toBe(0x232a);
  });

  it('makes U+2329 and U+3009 a pair, as the doc example says', () => {
    const open = pairedBracket(0x2329)!;
    expect(open.kind).toBe('open');
    expect(canonicalBracket(open.pair)).toBe(canonicalBracket(0x3009));
  });

  it('leaves every other code point alone', () => {
    for (const cp of [0x28, 0x29, 0x2329, 0x232a, 0x27e8, 0x27e9]) expect(canonicalBracket(cp)).toBe(cp);
  });
});
