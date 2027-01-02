import { describe, expect, it } from 'vitest';
import { freeSpot, PLACE_GAP } from './place';

const size = { width: 100, height: 50 };
const view = { x: -200, y: -100, width: 800, height: 600 };

describe('freeSpot', () => {
  it("takes the view's top-left, inset by the gap, when nothing is in the way", () => {
    expect(freeSpot([], size, view)).toEqual({ x: -200 + PLACE_GAP, y: -100 + PLACE_GAP });
  });

  it('steps past a box in the way, keeping the gap from it', () => {
    const box = { x: -200, y: -100, width: 150, height: 80 };
    const at = freeSpot([box], size, view);
    expect(at.y).toBe(-100 + PLACE_GAP);
    expect(at.x).toBeGreaterThanOrEqual(box.x + box.width + PLACE_GAP);
    expect(at.x).toBeLessThan(box.x + box.width + PLACE_GAP + 8);
  });

  it('never overlaps what it has already placed', () => {
    const boxes: { x: number; y: number; width: number; height: number }[] = [];
    for (let i = 0; i < 12; i++) boxes.push({ ...freeSpot(boxes, size, view), ...size });
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }
      expect(a.x).toBeGreaterThanOrEqual(view.x);
      expect(a.y + a.height).toBeLessThanOrEqual(view.y + view.height);
    }
  });

  it('goes right of the rightmost box when there is no view, or no room in it', () => {
    const boxes = [{ x: 0, y: 10, width: 100, height: 50 }, { x: 300, y: 40, width: 100, height: 50 }];
    expect(freeSpot(boxes, size, null)).toEqual({ x: 400 + PLACE_GAP, y: 40 });
    expect(freeSpot(boxes, size, { x: 0, y: 0, width: 120, height: 60 })).toEqual({ x: 400 + PLACE_GAP, y: 40 });
  });

  it('ends on a view far from the origin, where a step is below the spacing of floats', () => {
    const far = { x: 1e17, y: 1e17, width: 800, height: 600 };
    const box = { x: far.x - 100, y: far.y - 100, width: 2000, height: 2000 };
    expect(freeSpot([box], size, far)).toEqual({ x: box.x + box.width + PLACE_GAP, y: box.y });
  });

  it('finds a free stretch narrower than any step, the topmost and then leftmost spot', () => {
    const boxes = [{ x: 0, y: 24, width: 30, height: 80 }, { x: 250, y: 24, width: 40, height: 40 }];
    expect(freeSpot(boxes, { width: 80, height: 80 }, { x: 0, y: 0, width: 158, height: 128 })).toEqual({ x: 54, y: 24 });
  });

  it('answers the topmost, then leftmost, clear spot over random boxes', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const gapClear = (x: number, y: number, s: { width: number; height: number }, bs: readonly { x: number; y: number; width: number; height: number }[]) =>
      bs.every((b) => x >= b.x + b.width + PLACE_GAP || x + s.width + PLACE_GAP <= b.x || y >= b.y + b.height + PLACE_GAP || y + s.height + PLACE_GAP <= b.y);
    for (let round = 0; round < 40; round++) {
      const v = { x: 0, y: 0, width: 300, height: 200 };
      const s = { width: 20 + Math.floor(rand() * 60), height: 20 + Math.floor(rand() * 60) };
      const bs = Array.from({ length: 1 + Math.floor(rand() * 5) }, () => ({
        x: Math.floor(rand() * 300), y: Math.floor(rand() * 200), width: 5 + Math.floor(rand() * 80), height: 5 + Math.floor(rand() * 80),
      }));
      const at = freeSpot(bs, s, v);
      const inView = at.x >= PLACE_GAP && at.y >= PLACE_GAP && at.x + s.width + PLACE_GAP <= v.width && at.y + s.height + PLACE_GAP <= v.height;
      // Every whole-unit spot above it, or level with it and to its left, is taken.
      for (let y = PLACE_GAP; y + s.height + PLACE_GAP <= v.height; y++) {
        for (let x = PLACE_GAP; x + s.width + PLACE_GAP <= v.width; x++) {
          if (inView && (y > at.y || (y === at.y && x >= at.x))) break;
          expect(gapClear(x, y, s, bs)).toBe(false);
        }
      }
      if (inView) expect(gapClear(at.x, at.y, s, bs)).toBe(true);
    }
  });
});
