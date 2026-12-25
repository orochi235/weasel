import { describe, it, expect } from 'vitest';
import {
  dashForStrokeStyle,
  dashPattern,
  MAX_DASH_RUNS,
  scaledDash,
  strokeDashStyleOf,
  STROKE_DASH_RATIOS,
  type Stroke,
} from './paint';

describe('stroke dash styles', () => {
  it('scales a preset by the stroke width', () => {
    expect(dashForStrokeStyle('dashed', 1)).toEqual([3, 2]);
    expect(dashForStrokeStyle('dashed', 4)).toEqual([12, 8]);
    expect(dashForStrokeStyle('dotted', 2)).toEqual([2, 4]);
  });

  it('stores solid as no dash at all', () => {
    expect(dashForStrokeStyle('solid', 4)).toBeUndefined();
  });

  it('has no array for custom', () => {
    expect(dashForStrokeStyle('custom', 4)).toBeUndefined();
  });

  it('reads a `{ px }` width at scale 1, and a missing one as 1', () => {
    expect(dashForStrokeStyle('dashed', { px: 4 })).toEqual([12, 8]);
    expect(dashForStrokeStyle('dashed', undefined)).toEqual([3, 2]);
  });

  it('round-trips every preset at every width', () => {
    for (const style of ['dashed', 'dotted'] as const) {
      for (const width of [0.5, 1, 3, 7.25, 20]) {
        expect(strokeDashStyleOf(dashForStrokeStyle(style, width), width)).toBe(style);
      }
    }
  });

  it('reads an absent or empty dash as solid', () => {
    expect(strokeDashStyleOf(undefined, 4)).toBe('solid');
    expect(strokeDashStyleOf([], 4)).toBe('solid');
    expect(strokeDashStyleOf([0, 0], 4)).toBe('solid');
    expect(strokeDashStyleOf([5, -1], 4)).toBe('solid');
  });

  it('reads a dash with a non-finite entry as custom', () => {
    expect(strokeDashStyleOf([NaN, 2], 4)).toBe('custom');
  });

  it('reads an array matching no preset as custom', () => {
    expect(strokeDashStyleOf([9, 1, 2, 1], 4)).toBe('custom');
    expect(strokeDashStyleOf([5, 5], 4)).toBe('custom');
  });

  // The whole point of scaling: the same array is a different style at a
  // different width, and a control that ignored the width would report one
  // of them wrongly.
  it('reads the same array as a different style at a different width', () => {
    const dashedAt4 = dashForStrokeStyle('dashed', 4)!;
    expect(strokeDashStyleOf(dashedAt4, 4)).toBe('dashed');
    expect(strokeDashStyleOf(dashedAt4, 1)).toBe('custom');
  });

  it('tolerates the decimal trimming a round trip through SVG applies', () => {
    const w = 7 / 3;
    const trimmed = STROKE_DASH_RATIOS.dashed.map((r) => Math.round(r * w * 1000) / 1000);
    expect(strokeDashStyleOf(trimmed, w)).toBe('dashed');
  });
});

describe('dashPattern', () => {
  it('passes a pattern that advances through unchanged', () => {
    const dash = [4, 0, 1];
    expect(dashPattern(dash)).toBe(dash);
  });

  it('reads an absent, empty, all-zero or negative dash as solid', () => {
    for (const dash of [undefined, [], [0], [0, 0], [5, -1], [-2, -2]]) {
      expect(dashPattern(dash), JSON.stringify(dash)).toBe('solid');
    }
  });

  it('reads any non-finite entry as non-finite, ahead of a negative one', () => {
    for (const dash of [[NaN], [4, NaN], [Infinity, 1], [-1, -Infinity]]) {
      expect(dashPattern(dash), String(dash)).toBe('non-finite');
    }
  });

  it('reads a pattern that would cut its line into more than MAX_DASH_RUNS runs as solid', () => {
    const dash = [1, 1];
    expect(dashPattern(dash, MAX_DASH_RUNS)).toBe(dash);
    expect(dashPattern(dash, MAX_DASH_RUNS + 2)).toBe('solid');
    expect(dashPattern([1e-9, 1e-9], 100)).toBe('solid');
  });
});

describe('scaledDash', () => {
  it('types a scaled dash and offset as plain numbers, every other field as it was', () => {
    const preset: { dash: [4, 2]; dashOffset: 2; cap: 'round' } = { dash: [4, 2], dashOffset: 2, cap: 'round' };
    const scaled = scaledDash(preset, 3);
    const offset: number = scaled.dashOffset;
    const dash: number[] = scaled.dash;
    // @ts-expect-error a scaled offset holds 6, not the literal 2 it was given
    const two: 2 = scaled.dashOffset;
    const cap: 'round' = scaled.cap;
    expect([offset, dash, two, cap]).toEqual([6, [12, 6], 6, 'round']);
    // A `Stroke` scales to a `Stroke`, its optional fields still optional.
    const stroke: Stroke = scaledDash({ width: 1 } as Stroke, 2);
    expect(stroke).toEqual({ width: 1 });
  });
});
