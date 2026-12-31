import { describe, expect, it } from 'vitest';
import { boundsOfPath, pathFromD, type PolygonPath } from '@weasel-js/geom';
import { strokePartsOfLocal, strokeRegion } from './strokeRegion';

function points(p: PolygonPath): { x: number; y: number }[] {
  const out = [];
  const o = p.origin ?? { x: 0, y: 0 };
  for (let i = 0; i + 1 < p.coords.length; i += 2) out.push({ x: o.x + p.coords[i]!, y: o.y + p.coords[i + 1]! });
  return out;
}

it('returns only independently painted marker parts when the stroke has no paint', () => {
  const parts = strokePartsOfLocal(pathFromD('M0 0 L100 0'), {
    width: 4,
    markerStart: 'arrow',
    markerEnd: {
      key: 'red-arrow', size: 5,
      drawing: { d: 'M0 0 L-3 1.5 L-3 -1.5 Z', fill: { color: '#f00' }, outline: { width: 1, paint: 'line' } },
    },
  }, null);
  expect(parts.map(({ paint }) => paint)).toEqual([{ color: '#f00' }]);
});

describe('strokeRegion', () => {
  it('measures an absolute trim along the path as given, under a view that scales its axes apart', () => {
    const line = pathFromD('M0 0 L100 0');
    const outline = strokeRegion(line, { width: { px: 2 }, trim: { start: { length: 10 } } }, null, { scale: { x: 2, y: 1 } });
    expect(boundsOfPath(outline).x).toBeCloseTo(10, 3);
  });

  it('keeps a pixel-sized head its shape on screen under a frame that stretches the path', () => {
    // The node stores M0 0 L50 0 and its frame doubles x: the world path runs to 100.
    const line = pathFromD('M0 0 L100 0');
    const outline = strokeRegion(line, { width: 1, markerEnd: { key: 'arrow', size: { px: 12 } } }, [2, 0, 0, 1, 0, 0]);
    // The arrow is 3 sizes long and 3 wide: 36 px back from the tip at 100, 18 px either side.
    const head = points(outline).filter((p) => Math.abs(p.y) > 5);
    expect(Math.min(...head.map((p) => p.x))).toBeCloseTo(64, 1);
    expect(Math.max(...head.map((p) => Math.abs(p.y)))).toBeCloseTo(18, 1);
  });
});
