import { describe, expect, it } from 'vitest';
import { boundsOfPaths } from './boundsOfPaths';
import { polygonFromPoints, polylineFromPoints, rectPath } from './builder';

describe('boundsOfPaths', () => {
  it('returns null for an empty iterable', () => {
    expect(boundsOfPaths([])).toBeNull();
  });

  it('skips a path that draws nothing, and is null when no path draws', () => {
    for (const empty of [polygonFromPoints([]), polylineFromPoints([])]) {
      expect(boundsOfPaths([empty, rectPath(10000, 10000, 5, 5)])).toEqual({ kind: 'rect', x: 10000, y: 10000, width: 5, height: 5 });
      expect(boundsOfPaths([empty])).toBeNull();
    }
  });

  it('returns the rect itself for a single RectPath input', () => {
    const r = rectPath(10, 20, 30, 40);
    expect(boundsOfPaths([r])).toEqual({ kind: 'rect', x: 10, y: 20, width: 30, height: 40 });
  });

  it('envelopes mixed rect and polygon inputs', () => {
    const r = rectPath(0, 0, 10, 10);
    const p = polygonFromPoints([{ x: 50, y: 50 }, { x: 100, y: 80 }, { x: 70, y: 120 }]);
    expect(boundsOfPaths([r, p])).toEqual({
      kind: 'rect', x: 0, y: 0, width: 100, height: 120,
    });
  });
});
