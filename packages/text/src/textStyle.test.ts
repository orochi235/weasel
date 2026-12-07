/**
 * Tests for `resolveTextStyle` + `fontString`. Default fill-in for
 * `TextStyle` is load-bearing: the renderer never sees `undefined`
 * fields, and the text overlay relies on `caretColor` / `selectionBackground`
 * being deterministic derivatives of the node's fill when not specified.
 */
import { describe, it, expect } from 'vitest';
import {
  resolveTextStyle,
  resolveTextStyleInto,
  fontString,
  DEFAULT_TEXT_STYLE,
  DEFAULT_TEXT_FILL,
  type TextPaint,
} from './textStyle';

describe('resolveTextStyle', () => {
  it('returns DEFAULT_TEXT_STYLE for undefined input', () => {
    expect(resolveTextStyle()).toBe(DEFAULT_TEXT_STYLE);
  });

  it('empty style fills every field from defaults', () => {
    const r = resolveTextStyle({});
    expect(r.fontSize).toBe(DEFAULT_TEXT_STYLE.fontSize);
    expect(r.fontFamily).toBe(DEFAULT_TEXT_STYLE.fontFamily);
    expect(r.fontWeight).toBe(DEFAULT_TEXT_STYLE.fontWeight);
    expect(r.fontStyle).toBe(DEFAULT_TEXT_STYLE.fontStyle);
    expect(r.align).toBe(DEFAULT_TEXT_STYLE.align);
    expect(r.lineHeight).toBe(DEFAULT_TEXT_STYLE.lineHeight);
    expect(r.fill).toEqual(DEFAULT_TEXT_STYLE.fill);
  });

  it('caretColor defaults to the node fill\'s color', () => {
    const r = resolveTextStyle({}, { fill: { paint: { kind: 'solid', color: '#ff0000' } } });
    expect(r.caretColor).toBe('#ff0000');
  });

  it('caretColor falls back to #000 for non-solid fills', () => {
    // A pattern-paint shape (no `color` field) triggers the fallback.
    const patternPaint = { paint: { kind: 'texture', texture: 'whatever' } } as unknown as TextPaint['fill'];
    const r = resolveTextStyle({}, { fill: patternPaint });
    expect(r.caretColor).toBe('#000');
  });

  it('explicit caretColor overrides the fill-derived default', () => {
    const r = resolveTextStyle(
      { caretColor: '#00ff00' },
      { fill: { paint: { kind: 'solid', color: '#ff0000' } } },
    );
    expect(r.caretColor).toBe('#00ff00');
  });

  it('selectionBackground defaults to a 25% color-mix of caretColor', () => {
    const r = resolveTextStyle({}, { fill: { paint: { kind: 'solid', color: '#abcdef' } } });
    expect(r.selectionBackground).toBe('color-mix(in srgb, #abcdef 25%, transparent)');
  });

  it('explicit selectionBackground passes through', () => {
    const r = resolveTextStyle({ selectionBackground: 'rgba(0,0,255,0.4)' });
    expect(r.selectionBackground).toBe('rgba(0,0,255,0.4)');
  });

  it('selectionBackground=\'none\' resolves to null (opt-out)', () => {
    const r = resolveTextStyle({ selectionBackground: 'none' });
    expect(r.selectionBackground).toBeNull();
  });

  it('selectionColor defaults to null (browser uses text color)', () => {
    expect(resolveTextStyle({}).selectionColor).toBeNull();
  });

  it('explicit selectionColor passes through', () => {
    expect(resolveTextStyle({ selectionColor: '#fff' }).selectionColor).toBe('#fff');
  });

  it('individual style fields override their defaults', () => {
    const r = resolveTextStyle({
      fontSize: 24,
      fontFamily: 'Inter',
      fontWeight: 700,
      fontStyle: 'italic',
      align: 'center',
      lineHeight: 1.5,
    });
    expect(r.fontSize).toBe(24);
    expect(r.fontFamily).toBe('Inter');
    expect(r.fontWeight).toBe(700);
    expect(r.fontStyle).toBe('italic');
    expect(r.align).toBe('center');
    expect(r.lineHeight).toBe(1.5);
  });

  it('keeps an explicit `fill: null` rather than defaulting it to black', () => {
    expect(resolveTextStyle({}, { fill: null }).fill).toBeNull();
    expect(resolveTextStyle(undefined, { fill: null }).fill).toBeNull();
  });

  it('reads an absent fill, or one with no paint, as none rather than black', () => {
    expect(resolveTextStyle().fill).toBeNull();
    expect(resolveTextStyle({}).fill).toBeNull();
    expect(resolveTextStyle({}, {}).fill).toBeNull();
    expect(resolveTextStyle(undefined, { fill: {} }).fill).toBeNull();
    expect(resolveTextStyle({}).caretColor).toBe('#000');
  });

  it('DEFAULT_TEXT_FILL is the black a text creator writes', () => {
    expect(DEFAULT_TEXT_FILL).toEqual({ paint: { kind: 'solid', color: '#000' } });
  });

  it('caretColor falls back to #000 when there is no fill to derive it from', () => {
    expect(resolveTextStyle({}, { fill: null }).caretColor).toBe('#000');
  });
});

describe('fontString', () => {
  it('returns the canonical CSS font shorthand', () => {
    const s = resolveTextStyle({
      fontSize: 18, fontFamily: 'Helvetica', fontWeight: 600, fontStyle: 'italic',
    });
    expect(fontString(s)).toBe('italic 600 18px "Helvetica"');
  });

  it('writes a relative weight as the number layout resolves it to', () => {
    const s = resolveTextStyle({ fontSize: 18, fontFamily: 'Helvetica', fontWeight: 'bolder' });
    expect(fontString(s)).toBe('normal 700 18px "Helvetica"');
  });

  it('uses defaults when none specified', () => {
    expect(fontString(DEFAULT_TEXT_STYLE)).toBe('normal 400 16px sans-serif');
  });
});

describe('new typography keys', () => {
  it('defaults letterSpacing to 0 and decoration to off', () => {
    const s = resolveTextStyle({});
    expect(s.letterSpacing).toBe(0);
    expect(s.underline).toBe(false);
    expect(s.strikethrough).toBe(false);
  });

  it('passes explicit values through', () => {
    const s = resolveTextStyle({ letterSpacing: 1.5, underline: true, strikethrough: true });
    expect(s.letterSpacing).toBe(1.5);
    expect(s.underline).toBe(true);
    expect(s.strikethrough).toBe(true);
  });

  it('carries a script through, and leaves it absent when none is named', () => {
    expect(resolveTextStyle({ script: 'sub' }).script).toBe('sub');
    expect(resolveTextStyle({}).script).toBeUndefined();
    expect('script' in resolveTextStyle({ fontSize: 12 })).toBe(false);
  });

  it('carries a stroke only when one is painted, with or without a style', () => {
    const stroke = { paint: { kind: 'solid' as const, color: '#f00' }, width: 1 };
    expect(resolveTextStyle({}, { stroke }).stroke).toBe(stroke);
    expect(resolveTextStyle(undefined, { stroke }).stroke).toBe(stroke);
    expect('stroke' in resolveTextStyle({})).toBe(false);
    expect('stroke' in resolveTextStyle(undefined, { fill: { paint: { kind: 'solid', color: '#0f0' } } })).toBe(false);
  });
});

describe('resolveTextStyle screen-pixel sizes', () => {
  it('divides a `{ px }` fontSize by the view scale', () => {
    expect(resolveTextStyle({ fontSize: { px: 24 } }, undefined, 3).fontSize).toBe(8);
  });

  it('divides a `{ px }` letterSpacing by the view scale', () => {
    expect(resolveTextStyle({ letterSpacing: { px: 5 } }, undefined, 2).letterSpacing).toBe(2.5);
  });

  it('leaves a world-unit size alone at any scale', () => {
    expect(resolveTextStyle({ fontSize: 18 }, undefined, 7).fontSize).toBe(18);
  });

  it('defaults the scale to 1, reading a `{ px }` size as world units', () => {
    expect(resolveTextStyle({ fontSize: { px: 20 } }).fontSize).toBe(20);
  });

  it('holds its screen size as the scale changes', () => {
    const a = resolveTextStyle({ fontSize: { px: 16 } }, undefined, 2).fontSize * 2;
    const b = resolveTextStyle({ fontSize: { px: 16 } }, undefined, 8).fontSize * 8;
    expect(a).toBeCloseTo(b);
  });
});

describe('resolveTextStyleInto', () => {
  const STROKE = { paint: { kind: 'solid' as const, color: '#f00' }, width: 1 };

  it('resolves into the object it is handed what resolveTextStyle returns', () => {
    const out = { ...DEFAULT_TEXT_STYLE };
    const style = { fontFamily: 'inter', fontSize: { px: 12 }, script: 'super' as const, lang: 'fr' };
    const paint: TextPaint = { fill: { paint: { kind: 'solid', color: '#123' } }, stroke: STROKE };
    expect(resolveTextStyleInto(out, style, paint, 2)).toBe(out);
    expect(out).toEqual(resolveTextStyle(style, paint, 2));
  });

  it('refuses to write into the shared defaults resolveTextStyle hands back for no style', () => {
    const scratch = resolveTextStyle();
    expect(() => resolveTextStyleInto(scratch, { fontSize: 28, fontFamily: 'custom' })).toThrow(TypeError);
    expect(DEFAULT_TEXT_STYLE.fontSize).toBe(16);
    expect(resolveTextStyle().fontFamily).toBe('sans-serif');
  });

  it('clears the optional fields a previous resolution set', () => {
    const out = { ...DEFAULT_TEXT_STYLE };
    resolveTextStyleInto(out, { script: 'sub', lang: 'de' }, { stroke: STROKE });
    resolveTextStyleInto(out, { fontSize: 9 });
    expect(out.script).toBeUndefined();
    expect(out.lang).toBeUndefined();
    expect(out.stroke).toBeUndefined();
    expect(out).toEqual(resolveTextStyle({ fontSize: 9 }));
  });

  it('leaves the optional fields off a fresh resolution', () => {
    expect(Object.keys(resolveTextStyle({ fontSize: 9 }))).not.toContain('script');
  });
});
