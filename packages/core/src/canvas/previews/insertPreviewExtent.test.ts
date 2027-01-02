import { describe, expect, it } from 'vitest';
import { insertExtentInPlane, insertPreviewExtent } from './insertPreviewExtent';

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

it('maps oriented geometry into a reflected plane', () => {
  const extent = insertPreviewExtent({ shape: 'line', bounds, extras: undefined });
  const mapped = insertExtentInPlane(extent, null, { scale: { x: -1, y: 1 }, offset: { x: 0, y: 0 } });
  expect(mapped.bounds).toEqual({ x: -40, y: 20, width: 30, height: 40 });
  expect(mapped.geometry).toEqual({ kind: 'line', a: { x: -10, y: 20 }, b: { x: -40, y: 60 } });
});

it('normalizes boxes and landing extents with signed dimensions', () => {
  const signed = { x: 10, y: 0, width: -6, height: 4 };
  const normalized = { x: 4, y: 0, width: 6, height: 4 };
  expect(insertPreviewExtent({ shape: 'rect', bounds: signed, extras: undefined }).bounds).toEqual(normalized);
  expect(insertPreviewExtent({ shape: 'rect', bounds, extras: undefined, lands: signed }).bounds).toEqual(normalized);
});
