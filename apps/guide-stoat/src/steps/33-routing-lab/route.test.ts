import { describe, expect, it } from 'vitest';
import { rotatedRectContainsPoint } from '@weasel-js/core';
import { route as route34 } from '../34-lab-pages/route';
import { DEFAULTS, route as route33, type Point, type Rect, type Route, type Side } from './route';

const FROM: Rect = { x: 40, y: 60, width: 110, height: 64 };
const boxAt = (x: number, y: number, rotation = 0): Rect => ({ x, y, width: 110, height: 64, rotation });
const SIDES: Side[] = ['left', 'right', 'top', 'bottom'];

/** Whether an elbow, drawn sharp, passes through the inside of a box, by points along each leg. */
function crosses({ frame }: Route, box: Rect): boolean {
  const inner = { ...box, x: box.x + 0.01, y: box.y + 0.01, width: box.width - 0.02, height: box.height - 0.02 };
  return frame[0].slice(1).some((b, i) => Array.from({ length: 101 }, (_, k) => k / 100).some((t) => {
    const a = frame[0][i];
    const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    return rotatedRectContainsPoint({ ...inner, rotation: box.rotation ?? 0 }, p.x, p.y);
  }));
}
/** Whether any leg runs back along the one before it. */
function doublesBack({ frame: [line] }: Route): boolean {
  const legs = line.slice(1).map((b, i): Point => ({ x: b.x - line[i].x, y: b.y - line[i].y }));
  return legs.some((leg, i) => i > 0 && leg.x * legs[i - 1].x + leg.y * legs[i - 1].y < 0);
}

describe.each([['step 33', route33], ['step 34', route34]])('%s', (_name, route) => {
  it.each([[1, 0], [10, 5], [40, 20], [400, 200]])('turns halfway across a gap of %d', (gap, stub) => {
    const r = route(FROM, boxAt(150 + gap, 80), DEFAULTS);
    expect(r.stub).toBe(stub);
    expect(r.points.length).toBeLessThanOrEqual(2);
  });

  it('goes around both boxes from any pinned side, wherever the second box is', () => {
    const places = [
      boxAt(300, 60), boxAt(300, 230), boxAt(160, 60), boxAt(-220, 60), boxAt(-220, 40),
      boxAt(40, 230), boxAt(40, 134), boxAt(90, 130), boxAt(40, -120), boxAt(60, -20),
    ];
    for (const to of places) {
      for (const side of SIDES) {
        const r = route(FROM, to, { ...DEFAULTS, side });
        const name = `${side} to ${to.x}, ${to.y}`;
        expect(r.side, name).toBe(side);
        expect([crosses(r, FROM), crosses(r, to), doublesBack(r)], name).toEqual([false, false, false]);
      }
    }
  });

  it('keeps a stub pinned past the second box\'s near side, and comes back to enter by that side', () => {
    const to = boxAt(300, 230);
    const r = route(FROM, to, { ...DEFAULTS, stub: 160 });
    expect(r.points[0]).toEqual({ x: 310, y: 92 });
    expect(r.points.at(-1)).toEqual({ x: 276, y: 262 });
    expect([crosses(r, FROM), crosses(r, to), doublesBack(r)]).toEqual([false, false, false]);
    // Straight ahead, the stub ends inside the box, so some of it has to cross, but never back over itself.
    expect(doublesBack(route(FROM, boxAt(300, 60), { ...DEFAULTS, stub: 160 }))).toBe(false);
  });

  it('runs its three legs between boxes that overlap', () => {
    const r = route(FROM, boxAt(100, 80), DEFAULTS);
    expect(r.stub).toBe(24);
    expect(r.points).toEqual([{ x: 174, y: 92 }, { x: 174, y: 112 }]);
  });

  it.each([
    [0, 55, 55],
    [Math.PI / 4, 32 * Math.SQRT2, 32 * Math.SQRT2],
    [Math.PI / 2, 32, 32],
  ])('ends on boxes turned by %d as they are drawn', (rotation, first, second) => {
    const from = { ...FROM, rotation };
    const to = boxAt(300, 230, rotation);
    const r = route(from, to, { ...DEFAULTS, side: 'right' });
    const [start, end] = [r.frame[0][0], r.frame[0].at(-1)!];
    expect(start.x).toBeCloseTo(95 + first);
    expect(start.y).toBeCloseTo(92);
    expect(end.x).toBeCloseTo(355 - second);
    expect(end.y).toBeCloseTo(262);
    for (const side of SIDES) {
      const pinned = route(from, to, { ...DEFAULTS, side });
      expect([crosses(pinned, from), crosses(pinned, to), doublesBack(pinned)], side).toEqual([false, false, false]);
    }
  });
});
