import { describe, expect, it } from 'vitest';
import type { CursorMarkName } from './glyphs';
import { cursorFor } from './registry';

describe('cursorFor, shrunk', () => {
  it('throws for an empty mark name whatever it cached, where a cached plain cursor answered for it', () => {
    cursorFor('pencil');
    // @ts-expect-error Exercise invalid untyped calls.
    expect(() => cursorFor('pencil', { mark: '' as CursorMarkName })).toThrow(/unknown cursor mark/);
  });
});
