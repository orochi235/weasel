import { describe, it, expect } from 'vitest';
import { fillHasInk, paintKey, strokeHasInk, strokeKey } from './paintKey';
import type { GradientPaint, Paint, Stroke } from './paint';

const gradient = (): Paint => ({
  kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
  stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }],
});

describe('paintKey', () => {
  it('is one key for two gradients built separately', () => {
    expect(paintKey(gradient())).toBe(paintKey(gradient()));
  });

  it('does not read field order', () => {
    const a: Paint = { kind: 'radial-gradient', center: { x: 1, y: 2 }, radius: 3, stops: [] };
    const b: Paint = { stops: [], radius: 3, center: { y: 2, x: 1 }, kind: 'radial-gradient' };
    expect(paintKey(a)).toBe(paintKey(b));
  });

  it('tells apart paints that differ in any field', () => {
    const other = { ...gradient(), opacity: 0.5 } as Paint;
    expect(paintKey(other)).not.toBe(paintKey(gradient()));
    expect(paintKey({ kind: 'hatch', color: '#000' })).not.toBe(paintKey({ kind: 'dots', color: '#000' }));
  });

  it('keys a gradient whose easing cannot be built as one with none', () => {
    const eased = (ease: unknown) => ({ ...gradient(), stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f', ease }] }) as Paint;
    const looped: Record<string, unknown> = {};
    looped.self = looped;
    for (const ease of [{ steps: 2n }, looped]) expect(paintKey(eased(ease))).toBe(paintKey(gradient()));
  });

  it('answers a string for a gradient whose stops are missing or are not stops', () => {
    const holding = (stops: unknown) => ({ ...gradient(), stops }) as unknown as Paint;
    const keys = [undefined, null, {}, [null], [{ offset: 0, color: '#f00' }, null], []].map((stops) => paintKey(holding(stops)));
    expect(keys.every((key) => typeof key === 'string')).toBe(true);
    expect(paintKey(holding(null))).toBe(paintKey(holding(null)));
    expect(keys).not.toContain(paintKey(gradient()));
  });

  it('tells apart gradients that differ only in hue direction or in one stop\'s ease', () => {
    const base = { ...gradient(), interpolate: 'oklch' } as GradientPaint;
    const eased = { ...base, stops: [base.stops[0]!, { ...base.stops[1]!, ease: 'ease-in' as const }] };
    expect(new Set([base, { ...base, hue: 'longer' as const }, eased].map(paintKey)).size).toBe(3);
  });

  it('reads a solid with its kind and opacity left to default as the spelled-out one', () => {
    expect(paintKey({ color: '#abc' })).toBe(paintKey({ kind: 'solid', color: '#abc', opacity: 1 }));
    expect(paintKey({ color: '#abc' })).not.toBe(paintKey({ color: '#abc', opacity: 0.5 }));
  });

  it("keys a solid by its color's alpha and its opacity together, which is what draws", () => {
    expect(paintKey({ color: 'rgba(255, 0, 0, 0.5)' })).toBe(paintKey({ color: '#f00', opacity: 0.5 }));
  });

  it('keys every fully transparent solid as one, since none draws anything', () => {
    expect(paintKey({ color: '#f00', opacity: 0 })).toBe(paintKey({ color: '#00f', opacity: 0 }));
    expect(paintKey({ color: 'transparent' })).toBe(paintKey({ color: 'rgba(0, 255, 0, 0)' }));
    expect(paintKey({ color: '#f00', opacity: 0 })).not.toBe(paintKey(null));
  });

  it('keys two spellings of one solid color as one', () => {
    expect(paintKey({ color: '#fff' })).toBe(paintKey({ color: '#FFFFFF' }));
    expect(paintKey({ color: 'white' })).toBe(paintKey({ color: 'rgb(255 255 255)' }));
    expect(paintKey({ color: '#fff' })).not.toBe(paintKey({ color: '#fffe' }));
    expect(paintKey({ color: 'not a color' })).toBe(paintKey({ color: 'not a color' }));
    expect(paintKey({ color: 'not a color' })).not.toBe(paintKey({ color: 'also not one' }));
  });

  it('reads a solid again on every call, so one recolored in place takes its new key', () => {
    const paint = { color: 'red' };
    const red = paintKey(paint);
    paint.color = 'blue';
    expect(paintKey(paint)).toBe(paintKey({ color: 'blue' }));
    expect(paintKey({ color: 'red' })).toBe(red);
    expect(paintKey(paint)).not.toBe(red);
  });

  it('keys no paint apart from every paint', () => {
    expect(paintKey(null)).toBe(paintKey(undefined));
    expect(paintKey(null)).not.toBe(paintKey({ color: 'none' }));
  });
});

describe('strokeHasInk', () => {
  it('is false for a stroke whose dash is non-finite, which draws nothing', () => {
    const stroke: Stroke = { paint: { color: '#000' }, width: 2, dash: [Number.NaN, 4] };
    expect(strokeHasInk(stroke)).toBe(false);
    expect(strokeKey(stroke)).toBe('none');
    expect(strokeHasInk({ ...stroke, dash: [2, 4] })).toBe(true);
  });

  it('is false with no paint or no width', () => {
    expect(strokeHasInk(undefined)).toBe(false);
    expect(strokeHasInk({ width: 2 })).toBe(false);
    expect(strokeHasInk({ paint: { color: '#000' }, width: 0 })).toBe(false);
    expect(strokeHasInk({ paint: { color: '#000' }, width: { px: 0 } })).toBe(false);
  });

  it('is false for an infinite width, which the tessellator draws nothing for', () => {
    expect(strokeHasInk({ paint: { color: '#000' }, width: Infinity })).toBe(false);
    expect(strokeHasInk({ paint: { color: '#000' }, width: { px: Infinity } })).toBe(false);
  });

  it('is true for a painted stroke at the default width', () => {
    expect(strokeHasInk({ paint: { color: '#000' } })).toBe(true);
    expect(strokeHasInk({ paint: { color: '#000' }, width: { px: 1 } })).toBe(true);
  });
});

describe('fillHasInk', () => {
  it('is false for a fill that holds no paint', () => {
    expect(fillHasInk(null)).toBe(false);
    expect(fillHasInk({})).toBe(false);
    expect(fillHasInk({ paint: { color: '#000' } })).toBe(true);
  });
});

describe('strokeKey', () => {
  const red: Stroke = { paint: { color: '#f00' }, width: 2 };

  it('is one key for every stroke that puts no ink down', () => {
    expect(strokeKey(undefined)).toBe(strokeKey({ width: 2 }));
    expect(strokeKey(undefined)).toBe(strokeKey({ paint: { color: '#f00' }, width: 0 }));
    expect(strokeKey(undefined)).not.toBe(strokeKey(red));
  });

  it('reads an omitted field as its default', () => {
    expect(strokeKey({ paint: { color: '#f00' } })).toBe(strokeKey({
      paint: { color: '#f00' }, width: 1, join: 'miter', cap: 'butt', miterLimit: 4, align: 'center', dash: [],
    }));
  });

  it('keys a screen-pixel width apart from the same number of world units', () => {
    expect(strokeKey({ ...red, width: { px: 2 } })).not.toBe(strokeKey(red));
  });

  it('reads a solid paint again on every call, so a stroke recolored in place takes its new key', () => {
    const stroke = { paint: { color: 'red' }, width: 2 };
    const before = strokeKey(stroke);
    stroke.paint.color = 'blue';
    expect(strokeKey(stroke)).toBe(strokeKey({ paint: { color: 'blue' }, width: 2 }));
    expect(strokeKey(stroke)).not.toBe(before);
  });

  it('tells apart strokes that differ in paint, shape, or dash', () => {
    const keys = [
      red,
      { ...red, paint: { color: '#00f' } },
      { ...red, join: 'round' as const },
      { ...red, cap: 'round' as const },
      { ...red, dash: [1, 2] },
      { ...red, align: 'inner' as const },
      { ...red, markerEnd: 'arrow' },
    ].map(strokeKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('keys a stroke that draws only its heads apart from no stroke, and by its heads', () => {
    const none = strokeKey(undefined);
    expect(strokeKey({ markerEnd: 'arrow' })).not.toBe(none);
    expect(strokeKey({ markerEnd: 'arrow' })).not.toBe(strokeKey({ markerEnd: 'circle' }));
    expect(strokeKey({ markerEnd: 'arrow' })).not.toBe(strokeKey({ markerStart: 'arrow' }));
    // A dash that draws no line still leaves the heads, in the stroke's paint.
    expect(strokeKey({ ...red, dash: [Infinity, 1], markerEnd: 'arrow' })).not.toBe(none);
    expect(strokeKey({ ...red, dash: [Infinity, 1], markerEnd: 'arrow' })).not.toBe(strokeKey({ dash: [Infinity, 1], markerEnd: 'arrow', width: 2 }));
  });

  it('keys heads at a width nothing draws at as no stroke', () => {
    const none = strokeKey(undefined);
    expect(strokeKey({ markerEnd: 'arrow', width: 0 })).toBe(none);
    expect(strokeKey({ markerEnd: 'arrow', width: Infinity })).toBe(none);
    expect(strokeKey({ ...red, markerEnd: 'arrow', width: { px: 0 } })).toBe(none);
  });
});
