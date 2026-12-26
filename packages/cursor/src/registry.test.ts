import type { CursorGlyphName } from './glyphs';
import { describe, expect, it } from 'vitest';
import { cursorFor, cursorGlyph } from './registry';
import type { CursorForOptions, CursorGlyphOptions } from './registry';

describe('cursorFor', () => {
  it('throws for an unknown name even when its cache key matches a marked glyph already baked', () => {
    cursorFor('pen', { mark: 'add' });
    expect(() => cursorFor('pen+add' as CursorGlyphName)).toThrow(/unknown cursor glyph/);
  });

  it('returns a bakeable cursor string for a known glyph', () => {
    expect(cursorFor('pencil')).toMatch(/^url\("data:image\/svg\+xml,/);
  });

  it('memoizes on name and options', () => {
    // The hover pump calls this on every idle pointermove; an unmemoized bake
    // would build a fresh data URI per pointer event.
    expect(cursorFor('pencil', { size: 24 })).toBe(cursorFor('pencil', { size: 24 }));
  });

  it('does not collide across sizes', () => {
    expect(cursorFor('pencil', { size: 24 })).not.toBe(cursorFor('pencil', { size: 32 }));
  });

  it('does not collide across fallbacks', () => {
    expect(cursorFor('pencil', { fallback: 'crosshair' })).not.toBe(
      cursorFor('pencil', { fallback: 'default' }),
    );
  });

  it('throws on an unknown glyph name rather than yielding an empty cursor', () => {
    // @ts-expect-error — exercising the runtime guard behind the type.
    expect(() => cursorFor('trowel')).toThrow(/trowel/);
  });

  it('throws on a glyph or mark named like an Object.prototype member', () => {
    // @ts-expect-error — exercising the runtime guard behind the type.
    expect(() => cursorFor('constructor')).toThrow(/unknown cursor glyph: constructor/);
    // @ts-expect-error — as above.
    expect(() => cursorFor('crosshair', { mark: 'toString' })).toThrow(/unknown cursor mark: toString/);
  });
});

describe('cursorFor rotation', () => {
  it('does not collide across angles', () => {
    expect(cursorFor('pencil', { angle: 0 })).not.toBe(
      cursorFor('pencil', { angle: Math.PI / 2 }),
    );
  });

  it('shares one entry across angles inside a step', () => {
    // The hover pump feeds a continuously varying selection rotation. Keying
    // on the raw angle would mint an entry per pointer event and never hit.
    expect(cursorFor('pencil', { angle: 0.01 })).toBe(cursorFor('pencil', { angle: 0 }));
    expect(cursorFor('pencil', { angle: Math.PI * 2 })).toBe(cursorFor('pencil', { angle: 0 }));
  });
});

describe('the options types', () => {
  it('hold a mark for a glyph with a slot, and by default', () => {
    const baked: CursorForOptions = { mark: 'add', fallback: 'crosshair' };
    const marked: CursorGlyphOptions = { mark: 'rect' };
    const named: CursorForOptions<'pen'> = baked;
    expect(cursorFor('pen', named)).toBe(cursorFor('pen', { mark: 'add', fallback: 'crosshair' }));
    expect(cursorGlyph('crosshair', marked)).toBe(cursorGlyph('crosshair', { mark: 'rect' }));
  });

  it('refuse a mark for a glyph with no slot, and for a name that may be one', () => {
    // @ts-expect-error Resize has no mark slot.
    const unslotted: CursorForOptions<'resize'> = { mark: 'add' };
    // @ts-expect-error Some glyphs have no mark slot.
    const any: CursorGlyphOptions<CursorGlyphName> = { mark: 'add' };
    // @ts-expect-error The default options may carry a mark.
    expect(() => cursorFor('resize', { mark: 'add' } as CursorForOptions)).toThrow(/no slot/);
    expect([unslotted.mark, any.mark]).toEqual(['add', 'add']);
  });
});
