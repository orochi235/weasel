import { describe, expect, it } from 'vitest';
import type { PolygonPath } from '../path';
import { anchorsToPath, pathToAnchors, type PenAnchor } from './anchors';
import { cornerFrames } from './corners';
import { resamplePath } from './resamplePath';
import { simplifyPath } from './simplifyPath';

const round = (radius: number) => ({ shape: 'round' as const, radius });
const trims = (path: PolygonPath) => {
  const sub = pathToAnchors(path).anchors[0];
  return cornerFrames(path).filter((f) => f.spec).map((f) => ({ x: sub[f.index].x, y: sub[f.index].y, trim: f.trim }));
};
const pathOf = (sub: PenAnchor[], closed = false) => anchorsToPath([sub], [closed]);

/** A clamped corner: the 10-unit segment into (100, 0) holds its 30 setback to 10. */
const clamped = (smooth: boolean) => pathOf([
  { x: 0, y: 0 },
  smooth ? { x: 90, y: 0, inHandle: { x: 60, y: 0 }, outHandle: { x: 93, y: 0 } } : { x: 90, y: 0 },
  { x: 100, y: 0, corner: round(30) },
  { x: 100, y: 100 },
]);
/** An unclamped corner, 30 along segments 100 long. */
const unclamped = pathOf([{ x: 0, y: 0 }, { x: 100, y: 0, corner: round(30) }, { x: 100, y: 100 }]);
/** Two corners on one 100-unit segment, 30 each. */
const shared = pathOf([
  { x: 0, y: 0 }, { x: 100, y: 0, corner: round(30) }, { x: 100, y: 100, corner: round(30) }, { x: 0, y: 100 },
]);

describe('a refit keeps the cut each corner draws', () => {
  for (const [name, source] of [['clamped', clamped(false)], ['clamped by a smooth anchor', clamped(true)], ['unclamped', unclamped], ['sharing a segment', shared]] as const) {
    it(`simplifyPath, ${name}`, () => {
      const out = simplifyPath(source, 0.5);
      expect(trims(out)).toEqual(trims(source));
    });

    it(`resamplePath, ${name}`, () => {
      const out = resamplePath(source, { spacing: 7, keepCorners: true });
      const before = trims(source);
      const after = trims(out);
      expect(after).toHaveLength(before.length);
      after.forEach((t, i) => {
        expect(t).toMatchObject({ x: before[i].x, y: before[i].y });
        expect(t.trim).toBeCloseTo(before[i].trim, 6);
      });
    });
  }
});
