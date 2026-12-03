import { describe, expect, it } from 'vitest';
import { insertPreviewExtent } from './insertPreviewExtent';

const bounds = { x: 10, y: 20, width: 30, height: 40 };

describe('insertPreviewExtent', () => {
  it.each(['line', 'polygon', 'star', 'pencil'])('falls back to the drag rect for a %s with no extras', (shape) => {
    for (const extras of [undefined, null, 7]) {
      const e = insertPreviewExtent({ shape, bounds, extras });
      expect(e.shape).toBe(shape);
      expect(Number.isFinite(e.bounds.width)).toBe(true);
    }
  });

  it('reads a line from the drag rect corners when extras is undefined', () => {
    const e = insertPreviewExtent({ shape: 'line', bounds, extras: undefined });
    expect(e.geometry).toEqual({ kind: 'line', a: { x: 10, y: 20 }, b: { x: 40, y: 60 } });
  });
});

describe('insertPreviewExtent with lands', () => {
  it('reports no extent on an axis its geometry has none on', () => {
    const e = insertPreviewExtent({
      shape: 'line', bounds, extras: { a: { x: 10, y: 20 }, b: { x: 40, y: 20 } },
      lands: { x: 0, y: 0, width: 60, height: 50 },
    });
    expect(e.geometry).toEqual({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 60, y: 0 } });
    expect(e.bounds).toEqual({ x: 0, y: 0, width: 60, height: 0 });
  });
});

describe('insertPreviewExtent with non-finite extras', () => {
  it.each([
    ['polygon', { rotation: NaN }], ['polygon', { radius: Infinity }], ['polygon', { center: { x: NaN, y: 0 } }],
    ['star', { outerRadius: -Infinity }], ['star', { innerRadiusRatio: NaN, rotation: Infinity }],
    ['line', { a: { x: NaN, y: 0 } }], ['pencil', { samples: [{ x: 0, y: 0 }, { x: Infinity, y: 5 }, { x: 4, y: 3 }] }],
  ])('reads a %s with %o at its defaults and keeps finite bounds', (shape, extras) => {
    const e = insertPreviewExtent({ shape, bounds, extras });
    const { x, y, width, height } = e.bounds;
    expect([x, y, width, height].every(Number.isFinite)).toBe(true);
    expect(JSON.stringify(e.geometry)).not.toMatch(/null/);
  });
});
