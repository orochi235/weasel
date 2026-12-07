import { describe, expect, it } from 'vitest';
import { decimal } from './kinds/plain';
import { parseAs, present } from './present';
import { withInfinity } from './quantity';

describe('reading an infinity word back', () => {
  it('reads a word written with spaces around it as the text it shows', () => {
    const d = withInfinity(decimal(), ' never ');
    expect(parseAs(present(Infinity, d).text, d)).toBe(Infinity);
  });
});
