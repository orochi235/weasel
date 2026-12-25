import { describe, it, expect } from 'vitest';
import { rectPath } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { registerMarker, type MarkerEntry } from './strokeMarkers';
import { markerReach } from './markerReach';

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
