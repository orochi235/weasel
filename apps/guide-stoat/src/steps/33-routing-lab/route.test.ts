import { describe, expect, it } from 'vitest';
import { rotatedRectContainsPoint } from '@weasel-js/core';
import { forEachSegment, PATH_C, PATH_L, PATH_M, resolveCorners, type PolygonPath } from '@weasel-js/geom';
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

/** Whether two legs of the line that do not adjoin share a point. */
function meetsItself({ frame: [line] }: Route): boolean {
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const within = (a: Point, b: Point, p: Point) => Math.min(a.x, b.x) <= p.x && p.x <= Math.max(a.x, b.x)
    && Math.min(a.y, b.y) <= p.y && p.y <= Math.max(a.y, b.y);
  const meet = (a: Point, b: Point, c: Point, d: Point) => {
    const [d1, d2, d3, d4] = [cross(c, d, a), cross(c, d, b), cross(a, b, c), cross(a, b, d)];
    if (d1 * d2 < 0 && d3 * d4 < 0) return true;
    return (d1 === 0 && within(c, d, a)) || (d2 === 0 && within(c, d, b)) || (d3 === 0 && within(a, b, c))
      || (d4 === 0 && within(a, b, d));
  };
  for (let i = 0; i + 1 < line.length; i++) {
    for (let j = i + 2; j + 1 < line.length; j++) if (meet(line[i], line[i + 1], line[j], line[j + 1])) return true;
  }
  return false;
}
/** Points along the path as drawn, its corners rounded: every line's ends and 32 points on every curve. */
function drawnPoints({ path }: Route): Point[] {
  const resolved = resolveCorners(path as PolygonPath);
  const { commands, coords } = resolved;
  const out: Point[] = [];
  forEachSegment(commands, coords, (cmd, at, px, py) => {
    if (cmd === PATH_M || cmd === PATH_L) out.push({ x: coords[at], y: coords[at + 1] });
    if (cmd !== PATH_C) return;
    const [x1, y1, x2, y2, x3, y3] = Array.from(coords.subarray(at, at + 6));
    for (let k = 1; k <= 32; k++) {
      const t = k / 32;
      const s = 1 - t;
      out.push({
        x: s * s * s * px + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t * t * t * x3,
        y: s * s * s * py + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t * t * t * y3,
      });
    }
  }, { x: 0, y: 0 });
  return out;
}
const inside = (box: Rect, p: Point) => rotatedRectContainsPoint(
  { x: box.x + 0.01, y: box.y + 0.01, width: box.width - 0.02, height: box.height - 0.02, rotation: box.rotation ?? 0 },
  p.x, p.y,
);

describe.each([['step 33', route33], ['step 34', route34]])('%s', (_name, route) => {
  it.each([[1, 0.5], [10, 5], [40, 20], [400, 200]])('turns halfway across a gap of %d', (gap, stub) => {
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

  it('goes round the second box rather than across its own stub', () => {
    const to = boxAt(300, 100);
    const r = route(FROM, to, { ...DEFAULTS, stub: 160, radius: 0 });
    expect(r.points[0]).toEqual({ x: 310, y: 92 });
    expect([crosses(r, FROM), crosses(r, to), doublesBack(r), meetsItself(r)]).toEqual([false, false, false, false]);
  });

  it('keeps its legs from folding back between aligned boxes that overlap', () => {
    const r = route(FROM, boxAt(100, 60), DEFAULTS);
    expect(r.side).toBe('right');
    expect([doublesBack(r), meetsItself(r)]).toEqual([false, false]);
  });

  it('turns before a turned second box that reaches across its first leg', () => {
    const to = boxAt(159, 76, Math.PI / 4);
    const r = route(FROM, to, DEFAULTS);
    expect(r.stub).toBeGreaterThan(0);
    expect(r.stub).toBeLessThan(2.5);
    expect([crosses(r, FROM), crosses(r, to), doublesBack(r)]).toEqual([false, false, false]);
  });

  it('rounds no corner into a box that its sharp line clears', () => {
    const opening = route(FROM, boxAt(300, 230), DEFAULTS);
    expect(drawnPoints(opening).length).toBeGreaterThan(opening.frame[0].length);
    const to = boxAt(100, 126);
    for (const radius of [4, 12, 40]) {
      const r = route(FROM, to, { ...DEFAULTS, side: 'right', stub: 0, radius });
      expect([crosses(r, FROM), crosses(r, to)], `radius ${radius}`).toEqual([false, false]);
      expect(drawnPoints(r).filter((p) => inside(FROM, p) || inside(to, p)), `radius ${radius}`).toEqual([]);
    }
  });

  it('runs out by half a gap narrower than a unit before it turns', () => {
    const r = route(FROM, boxAt(151, 230), { ...DEFAULTS, side: 'right' });
    expect(r.stub).toBe(0.5);
    const [start, turn] = r.frame[0];
    expect(turn.x - start.x).toBe(0.5);
    expect(turn.y).toBe(start.y);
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
