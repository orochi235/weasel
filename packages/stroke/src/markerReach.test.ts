import { describe, it, expect } from 'vitest';
import { boundsOfPath, pathFromD, polygonFromPoints, rectPath } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { registerMarker, type MarkerEntry } from './strokeMarkers';
import { markerReach } from './markerReach';
import { markerHeads } from './markerHeads';

const INK = { kind: 'solid', color: '#000' } as const;

function withMarker<T>(entry: MarkerEntry, run: () => T): T {
  const dispose = registerMarker(entry);
  try {
    return run();
  } finally {
    dispose();
  }
}

/** A head that ignores its size, as `MarkerCtx` allows: a square 10 either side of its anchor. */
const CONSTANT: MarkerEntry = { id: 'app-constant-head', reads: [], path: () => rectPath(-10, -10, 20, 20) };

describe('markerReach measures a head at the size it is drawn', () => {
  it('covers a constant head drawn smaller than one unit', () => {
    withMarker(CONSTANT, () => {
      const stroke: Stroke = { paint: INK, width: 1, markerEnd: { key: CONSTANT.id, size: 0.25 } };
      expect(markerReach(stroke).world).toBeCloseTo(Math.hypot(10, 10), 6);
    });
  });

  it('measures a { px } head as a uniform view at the scale builds it in world', () => {
    withMarker(CONSTANT, () => {
      const stroke: Stroke = { paint: INK, width: 1, markerEnd: { key: CONSTANT.id, size: { px: 4 } } };
      // At 2 px per unit the head is 10 world units out, which is 20 px.
      expect(markerReach(stroke, 2).px).toBeCloseTo(2 * Math.hypot(10, 10), 6);
      // At 1/2 px per unit it is drawn on screen at least as far as a stretched view builds it.
      expect(markerReach(stroke, 0.5).px).toBeCloseTo(Math.hypot(10, 10), 6);
    });
  });

  it('measures a mirrored view (negative scale) at its magnitude', () => {
    withMarker(CONSTANT, () => {
      const stroke: Stroke = { paint: INK, width: { px: 2 }, markerEnd: { key: CONSTANT.id, size: { px: 4 } } };
      for (const scale of [2, 0.5]) expect(markerReach(stroke, -scale)).toEqual(markerReach(stroke, scale));
    });
  });

  it('hands a head the stroke width resolved at the scale', () => {
    const seen: unknown[] = [];
    const reader: MarkerEntry = {
      id: 'app-reach-width-reader',
      reads: ['width'],
      path: ({ size, stroke }) => {
        seen.push(stroke.width);
        return rectPath(-size, -size / 2, size, size);
      },
    };
    withMarker(reader, () => {
      markerReach({ paint: INK, width: { px: 4 }, markerEnd: { key: reader.id, size: 3 } }, 2);
      expect(seen).toEqual([2]);
    });
  });

  it('scales an outline with the head', () => {
    const outlined: MarkerEntry = { ...CONSTANT, id: 'app-outlined-head', outline: { width: 2 } };
    withMarker(outlined, () => {
      const stroke: Stroke = { paint: INK, width: 1, markerEnd: { key: outlined.id, size: 3 } };
      expect(markerReach(stroke).world).toBeCloseTo(Math.hypot(10, 10) + 3, 6);
    });
  });
});

describe('markerReach of a seated head', () => {
  // Its back 3 units behind the anchor and its point 10 ahead, the line stopping 3 short.
  const LONG: MarkerEntry = {
    id: 'app-long-seated', reads: [], inset: 3,
    path: ({ size }) => polygonFromPoints([{ x: 10 * size, y: 0 }, { x: -3 * size, y: size }, { x: -3 * size, y: -size }]),
  };

  it.each([['auto', undefined], ['a fixed angle', Math.PI / 2]] as const)('covers it at %s when it sits off the path\'s end', (_, orient) => {
    const entry: MarkerEntry = orient === undefined ? LONG : { ...LONG, id: 'app-long-fixed', orient };
    withMarker(entry, () => {
      const path = pathFromD('M0 0 L100 0 L100 29');
      const stroke: Stroke = { paint: INK, width: 10, markerEnd: entry.id };
      const reach = markerReach(stroke).world;
      const b = boundsOfPath(path);
      for (const head of markerHeads(path, stroke, 10, undefined)) {
        const c = head.path.coords;
        for (let i = 0; i < c.length; i += 2) {
          expect(c[i]).toBeGreaterThanOrEqual(b.x - reach - 1e-6);
          expect(c[i]).toBeLessThanOrEqual(b.x + b.width + reach + 1e-6);
          expect(c[i + 1]).toBeGreaterThanOrEqual(b.y - reach - 1e-6);
          expect(c[i + 1]).toBeLessThanOrEqual(b.y + b.height + reach + 1e-6);
        }
      }
    });
  });

  it('barely grows a head whose back is at its inset', () => {
    const arrowLike: MarkerEntry = {
      id: 'app-arrow-like', reads: [], inset: 4,
      path: ({ size }) => polygonFromPoints([{ x: 0, y: 0 }, { x: -4 * size, y: size }, { x: -4 * size, y: -size }]),
    };
    withMarker(arrowLike, () => {
      const at = (role: 'markerEnd' | 'markerMid') => markerReach({ paint: INK, width: 1, [role]: arrowLike.id }).world;
      expect(at('markerEnd')).toBeCloseTo(at('markerMid'), 6);
    });
  });
});
