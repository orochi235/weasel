import { describe, expect, it, vi } from 'vitest';
import { measurePath, pathToD, pointAlongPath, rotatedRectContainsPoint } from '@weasel-js/core';
import { lerp } from '@weasel-js/geom';
import { ROUTE_LAYERS as layers34 } from '../34-lab-pages/layers';
import { route as route34 } from '../34-lab-pages/route';
import type { RoutingConfig } from './config';
import { ROUTE_LAYERS as layers33 } from './layers';
import { DEFAULTS, route as route33, type Point, type Rect, type Route, type Side } from './route';

const FROM: Rect = { x: 40, y: 60, width: 110, height: 64 };
const boxAt = (x: number, y: number, rotation = 0): Rect => ({ x, y, width: 110, height: 64, rotation });
const SIDES: Side[] = ['left', 'right', 'top', 'bottom'];

/** Whether an elbow, drawn sharp, passes through the inside of a box, by points along each leg. */
function crosses({ frame }: Route, box: Rect): boolean {
  const inner = { ...box, x: box.x + 0.01, y: box.y + 0.01, width: box.width - 0.02, height: box.height - 0.02 };
  return frame[0].slice(1).some((b, i) => Array.from({ length: 101 }, (_, k) => k / 100).some((t) => {
    const a = frame[0][i];
    const p = { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
    return rotatedRectContainsPoint({ ...inner, rotation: box.rotation ?? 0 }, p.x, p.y);
  }));
}
/** Whether a route, drawn with its corners rounded, passes through the inside of a box, by points a quarter unit apart.
 *  The box is taken in by 0.05, past the 1e-3 of a radius a round corner's curves may stray from the true arc. */
function pathCrosses({ path }: Route, box: Rect): boolean {
  const inner = { ...box, x: box.x + 0.05, y: box.y + 0.05, width: box.width - 0.1, height: box.height - 0.1 };
  const measure = measurePath(path);
  if (!measure) return false;
  return Array.from({ length: Math.ceil(measure.length * 4) + 1 }, (_, k) => measure.at(k / 4).point)
    .some((p) => rotatedRectContainsPoint({ ...inner, rotation: box.rotation ?? 0 }, p.x, p.y));
}
/** Whether segments `ab` and `cd` touch or cross. */
function meet(a: Point, b: Point, c: Point, d: Point): boolean {
  const turn = (p: Point, q: Point, r: Point) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  const on = (p: Point, q: Point, r: Point) =>
    Math.min(p.x, q.x) <= r.x && r.x <= Math.max(p.x, q.x) && Math.min(p.y, q.y) <= r.y && r.y <= Math.max(p.y, q.y);
  const [o1, o2, o3, o4] = [turn(a, b, c), turn(a, b, d), turn(c, d, a), turn(c, d, b)];
  if (o1 * o2 < 0 && o3 * o4 < 0) return true;
  return (o1 === 0 && on(a, b, c)) || (o2 === 0 && on(a, b, d)) || (o3 === 0 && on(c, d, a)) || (o4 === 0 && on(c, d, b));
}
/** Whether two legs that do not follow one another touch or cross. */
function runsIntoItself({ frame: [line] }: Route): boolean {
  return line.some((a, i) => line.slice(i + 2, -1).some((c, k) => meet(a, line[i + 1], c, line[i + 3 + k])));
}
/** Whether any leg runs back along the one before it. */
function doublesBack({ frame: [line] }: Route): boolean {
  const legs = line.slice(1).map((b, i): Point => ({ x: b.x - line[i].x, y: b.y - line[i].y }));
  return legs.some((leg, i) => i > 0 && leg.x * legs[i - 1].x + leg.y * legs[i - 1].y < 0);
}

describe.each([['step 33', route33, layers33], ['step 34', route34, layers34]])('%s', (_name, route, layers) => {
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
        expect([crosses(r, FROM), crosses(r, to), doublesBack(r), runsIntoItself(r)], name)
          .toEqual([false, false, false, false]);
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

  it('takes the lane that keeps clear of its own stub where both are as short', () => {
    const to = boxAt(300, 110);
    const r = route(FROM, to, { ...DEFAULTS, radius: 0, stub: 270 });
    expect(r.frame[0]).toEqual([
      { x: 150, y: 92 }, { x: 420, y: 92 }, { x: 420, y: 198 }, { x: 276, y: 198 }, { x: 276, y: 142 }, { x: 300, y: 142 },
    ]);
    expect([crosses(r, FROM), crosses(r, to), doublesBack(r), runsIntoItself(r)]).toEqual([false, false, false, false]);
  });

  it('sends no stub into a box that touches the first, and draws the route of one point that leaves', () => {
    const to = boxAt(150, 60);
    const r = route(FROM, to, DEFAULTS);
    expect(r.stub).toBe(0);
    expect(r.frame).toEqual([[{ x: 150, y: 92 }]]);
    expect(r.points).toEqual([]);
    expect(() => pathToD(r.path)).not.toThrow();
    expect(measurePath(r.path)?.length ?? 0).toBe(0);
    // A path of one point may measure as none; where it measures, the marker sits on that point.
    const marker = pointAlongPath(r.path, 0.5)?.point ?? { x: 150, y: 92 };
    expect(marker).toEqual({ x: 150, y: 92 });
    vi.stubGlobal('Path2D', class {});
    try {
      const g = new Proxy({}, { get: () => () => {}, set: () => true }) as CanvasRenderingContext2D;
      const config = { style: 'elbow', radius: 12, tension: 0.5 } as RoutingConfig;
      for (const layer of layers) {
        expect(() => layer.draw(g, { state: { from: FROM, to }, config, zoom: 1, elapsed: 0, pass: 0, phase: 0.5 }))
          .not.toThrow();
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('runs along the edge two touching boxes share, between anchors apart on it', () => {
    const to = boxAt(150, 80);
    const r = route(FROM, to, DEFAULTS);
    expect(r.stub).toBe(0);
    expect(r.frame).toEqual([[{ x: 150, y: 92 }, { x: 150, y: 112 }]]);
    expect([crosses(r, FROM), crosses(r, to)]).toEqual([false, false]);
  });

  it('turns before a turned box whose corner stands in the way of the stub it would pick', () => {
    const from: Rect = { x: 0, y: 0, width: 20, height: 20 };
    const size = 25 * Math.SQRT2;
    const to: Rect = { x: 35 - size / 2, y: 33 - size / 2, width: size, height: size, rotation: Math.PI / 4 };
    const r = route(from, to, DEFAULTS);
    expect(r.side).toBe('right');
    expect(r.stub).toBe(6);
    expect(r.points[0]).toEqual({ x: 26, y: 10 });
    expect([crosses(r, from), crosses(r, to), doublesBack(r), runsIntoItself(r)]).toEqual([false, false, false, false]);
  });

  it('rounds no corner into a box its legs keep clear of', () => {
    const places = [
      boxAt(300, 60), boxAt(300, 230), boxAt(160, 60), boxAt(-220, 60), boxAt(-220, 40),
      boxAt(40, 230), boxAt(40, 134), boxAt(90, 130), boxAt(40, -120), boxAt(60, -20),
      boxAt(145, 126), boxAt(151, 130), boxAt(155, 100), boxAt(152, 20), boxAt(-115, 70), boxAt(40, 126), boxAt(60, -6),
    ];
    for (const to of places) {
      for (const side of [undefined, ...SIDES]) {
        for (const stub of [undefined, 1, 4]) {
          const r = route(FROM, to, { ...DEFAULTS, side, stub, radius: 40 });
          const name = `${side ?? 'auto'} side, ${stub ?? 'auto'} stub, to ${to.x}, ${to.y}`;
          expect([FROM, to].filter((box) => !crosses(r, box) && pathCrosses(r, box)), name).toEqual([]);
        }
      }
    }
  });

  it('cuts the radius to keep out of the first box where a lane runs close under it', () => {
    const to = boxAt(145, 126);
    const r = route(FROM, to, { ...DEFAULTS, side: 'right', stub: 1, radius: 40 });
    expect(r.points.slice(1, 3)).toEqual([{ x: 151, y: 125 }, { x: 121, y: 125 }]);
    expect([crosses(r, FROM), crosses(r, to), pathCrosses(r, FROM), pathCrosses(r, to)])
      .toEqual([false, false, false, false]);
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

  it('goes round the second box rather than across its own stub', () => {
    const to = boxAt(300, 100);
    const r = route(FROM, to, { ...DEFAULTS, stub: 160, radius: 0 });
    expect(r.points[0]).toEqual({ x: 310, y: 92 });
    expect([crosses(r, FROM), crosses(r, to), doublesBack(r), runsIntoItself(r)]).toEqual([false, false, false, false]);
  });

  it.each([
    ['straight', 0.5], ['curved', 0],
  ] as const)('runs a %s segment at tension %d out of a side it can leave by', (style, tension) => {
    const settings = { ...DEFAULTS, style, tension };
    // Behind the pinned side, the segment would run back through its own box: it leaves by the side facing instead.
    expect(route(FROM, boxAt(300, 230), { ...settings, side: 'left' }).side).toBe('right');
    expect(route(FROM, boxAt(-220, 60), { ...settings, side: 'right' }).side).toBe('left');
    // A side whose segment runs clear stays pinned, and overlapping boxes, where no side is clear, keep the pin.
    expect(route(FROM, boxAt(300, 230), { ...settings, side: 'bottom' }).side).toBe('bottom');
    expect(route(FROM, boxAt(100, 80), { ...settings, side: 'left' }).side).toBe('left');
  });

  it('keeps a curve\'s pinned side where its tension can bend it out', () => {
    expect(route(FROM, boxAt(300, 230), { ...DEFAULTS, style: 'curved', side: 'left' }).side).toBe('left');
  });
});
