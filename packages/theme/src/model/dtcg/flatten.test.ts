import { describe, it, expect } from 'vitest';
import { flattenTokens } from './flatten';

describe('flattenTokens', () => {
  it('drops the type group from the name and inherits $type', () => {
    const out = flattenTokens({
      color: { $type: 'color', 'fg-muted': { $value: '#9ea1a8' } },
    });
    expect(out).toEqual({
      'fg-muted': { type: 'color', value: '#9ea1a8', alpha: undefined, description: undefined },
    });
  });

  it('takes a token named like an Object.prototype member as any other', () => {
    const out = flattenTokens({ color: { $type: 'color', constructor: { $value: '#112233' } } });
    expect(Object.hasOwn(out, 'constructor')).toBe(true);
  });

  it('carries $description and the alpha extension through', () => {
    const out = flattenTokens({
      color: {
        $type: 'color',
        line: { $value: '{color.fg}', $description: 'gridlines', $extensions: { 'com.weasel.alpha': 0.2 } },
      },
    });
    expect(out.line.alpha).toBe(0.2);
    expect(out.line.description).toBe('gridlines');
    expect(out.line.value).toBe('{color.fg}');
  });

  it('preserves array and numeric values verbatim', () => {
    const out = flattenTokens({
      cubicBezier: { $type: 'cubicBezier', 'ease-out-cubic': { $value: [0.33, 1, 0.68, 1] } },
      fontWeight: { $type: 'fontWeight', 'font-weight-bold': { $value: 400 } },
    });
    expect(out['ease-out-cubic'].value).toEqual([0.33, 1, 0.68, 1]);
    expect(out['font-weight-bold'].value).toBe(400);
  });

  it('refuses a nested group, naming it, rather than dropping its tokens', () => {
    expect(() => flattenTokens({ color: { $type: 'color', gray: { '100': { $value: '#eee' } } } })).toThrow(/"color\.gray" is a nested group/);
  });

  it('refuses an entry that is neither a token nor a group', () => {
    expect(() => flattenTokens({ color: { $type: 'color', fg: '#000' } })).toThrow(/"color\.fg" is not a token/);
    expect(() => flattenTokens({ color: '#000' })).toThrow(/"color" is not a type group/);
  });

  it('throws when a token has no resolvable $type', () => {
    expect(() => flattenTokens({ color: { fg: { $value: '#fff' } } }))
      .toThrow(/fg.*\$type/);
  });

  it('refuses a $type that is not a string, on a group or a token', () => {
    expect(() => flattenTokens({ color: { $type: 1, fg: { $value: '#fff' } } })).toThrow(/Group "color" has a \$type that is not a string/);
    expect(() => flattenTokens({ color: { $type: 'color', fg: { $type: null, $value: '#fff' } } })).toThrow(/Token "fg" has a \$type that is not a string/);
  });

  it('throws on a duplicate leaf name across type groups', () => {
    expect(() =>
      flattenTokens({
        color: { $type: 'color', line: { $value: '#fff' } },
        dimension: { $type: 'dimension', line: { $value: '2px' } },
      }),
    ).toThrow(/duplicate.*line/i);
  });

  it('throws on a leaf name a custom property cannot carry', () => {
    expect(() => flattenTokens({ dimension: { $type: 'dimension', 'font size': { $value: '12px' } } })).toThrow(
      /"font size" cannot name a token/,
    );
  });

  const valueOf = (type: string, $value: unknown) => flattenTokens({ g: { $type: type, t: { $value } } }).t.value;

  it('writes an object dimension or duration as a CSS length or time', () => {
    expect(valueOf('dimension', { value: 8, unit: 'px' })).toBe('8px');
    expect(valueOf('dimension', { value: 0.5, unit: 'rem' })).toBe('0.5rem');
    expect(valueOf('duration', { value: 120, unit: 'ms' })).toBe('120ms');
  });

  it('writes an object color in CSS’s own notation for its space, converting nothing', () => {
    expect(valueOf('color', { colorSpace: 'srgb', components: [1, 0, 0.5] })).toBe('#ff0080');
    expect(valueOf('color', { colorSpace: 'srgb', components: [1, 0, 0], alpha: 0.5 })).toBe('#ff000080');
    expect(valueOf('color', { colorSpace: 'oklch', components: [0.7, 0.3, 150] })).toBe('oklch(0.7 0.3 150)');
    expect(valueOf('color', { colorSpace: 'hsl', components: [210, 50, 40], alpha: 0.25 })).toBe('hsl(210 50% 40% / 0.25)');
    expect(valueOf('color', { colorSpace: 'display-p3', components: [1, 0, 0] })).toBe('color(display-p3 1 0 0)');
    expect(valueOf('color', { colorSpace: 'lch', components: [50, 0, 'none'] })).toBe('lch(50 0 none)');
  });

  it('keeps an sRGB color outside the gamut rather than clamping it into hex', () => {
    expect(valueOf('color', { colorSpace: 'srgb', components: [1.2, 0, -0.1] })).toBe('color(srgb 1.2 0 -0.1)');
  });

  it('throws naming the token for a value it cannot write as CSS', () => {
    expect(() => valueOf('color', { colorSpace: 'cmyk', components: [0, 0, 0, 1] })).toThrow(/"t".*cmyk/);
    expect(() => valueOf('shadow', { color: '#000', offsetX: '0px', offsetY: '1px', blur: '2px', spread: '0px' })).toThrow(/"t".*shadow/);
  });

  it('refuses a $description that is not a string', () => {
    expect(() => flattenTokens({ color: { $type: 'color', a: { $value: '#000000', $description: 5 } } })).toThrow(/"a" has a \$description that is not a string/);
  });

  it('refuses an alpha outside 0 to 1', () => {
    for (const alpha of [1.5, -0.25, Number.NaN, '0.5']) {
      expect(() => flattenTokens({ color: { $type: 'color', a: { $value: 'red', $extensions: { 'com.weasel.alpha': alpha } } } })).toThrow(/"a" has a com\.weasel\.alpha/);
    }
  });
});

describe('flattenTokens on a token outside any type group', () => {
  it('throws on a top-level token, naming it, rather than drop it', () => {
    expect(() => flattenTokens({ brand: { $type: 'color', $value: '#ff0000' } })).toThrow(/"brand" is a token/);
  });

  it('throws on a document that is itself a token', () => {
    expect(() => flattenTokens({ $type: 'color', $value: '#ff0000' })).toThrow(/root is a token/);
  });
});
