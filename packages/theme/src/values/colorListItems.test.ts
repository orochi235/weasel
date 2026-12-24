import { describe, expect, it } from 'vitest';
import { colorCount, colorItemAt, generatedPaletteCount, isSerializableColorList } from './colorListItems';

describe('generated color lists', () => {
  it('keeps a bounded number of generated palettes however many counts are asked for', () => {
    for (let count = 1; count <= 40; count++) colorItemAt({ generate: { count } }, 0);
    expect(generatedPaletteCount()).toBeLessThanOrEqual(16);
  });

  it('counts the colors colorAt wraps over, not the count asked for', () => {
    const list = { generate: { count: 2.5 } };
    expect(colorCount(list)).toBe(2);
    expect(colorItemAt(list, 2)).toBe(colorItemAt(list, 0));
  });
});

describe('colorItemAt on a bad index', () => {
  it('throws on a non-finite index rather than answering undefined', () => {
    for (const i of [NaN, Infinity, -Infinity]) {
      expect(() => colorItemAt(['#f00', '#0f0'], i)).toThrow(/not a finite number/);
      expect(() => colorItemAt({ generate: { count: 3 } }, i)).toThrow(/not a finite number/);
      expect(() => colorItemAt(() => '#f00', i)).toThrow(/not a finite number/);
    }
  });
});

describe('generated color list gates', () => {
  it('throws on gates that vary by an axis rather than dropping them', () => {
    const byMode = { by: 'mode', dark: { minContrast: 4 }, light: { minContrast: 3 } };
    expect(() => colorItemAt({ generate: { count: 4, gates: byMode as never } }, 0)).toThrow(/"by" is not a gate/);
    expect(() => colorItemAt({ generate: { count: 4, gates: { minContrast: { by: 'mode', dark: 4, light: 3 } as never } } }, 0))
      .toThrow(/gate "minContrast" must be a plain number/);
    expect(isSerializableColorList({ generate: { count: 4, gates: byMode } })).toBe(false);
  });

  it('passes plain gates to the generator', () => {
    expect(colorItemAt({ generate: { count: 4, gates: { minContrast: 3, order: 'farthest' } } }, 0)).toMatch(/^#[0-9a-f]{6}$/);
    expect(isSerializableColorList({ generate: { count: 4, gates: { minContrast: 3 } } })).toBe(true);
  });
});
