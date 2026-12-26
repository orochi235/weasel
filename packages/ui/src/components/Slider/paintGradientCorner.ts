import { cross, type Point } from '@weasel-js/geom';

/** How far out the polygons below reach from their corner, in px: past any band a slider draws. */
const FAR = 1e4;

/** The geometry where the band turns a corner, from leg A arriving along `tA` to leg B leaving along `tB`. The line
 *  between the legs is the corner's bisector, through its miter and its inner point. */
export interface CornerSplit {
  /** Leg A's side of the bisector, and leg B's, as polygon points. */
  sideA: string;
  sideB: string;
  /** The stretch of each side past its leg's butt end at the corner: the part of the miter the leg's stroke leaves. */
  wedgeA: string;
  wedgeB: string;
  /** Which side of the bisector a point is on: positive on A's. */
  side: (p: Point) => number;
}

const unit = (x: number, y: number): Point => {
  const l = Math.hypot(x, y);
  return { x: x / l, y: y / l };
};
const poly = (c: Point, ...rays: Point[]): string =>
  [c, ...rays.map((r) => ({ x: c.x + r.x * FAR, y: c.y + r.y * FAR }))].map((p) => `${p.x},${p.y}`).join(' ');

/** The split at corner `c`, or null where the heading does not turn or turns right back, leaving no bisector. */
export function cornerSplit(c: Point, tA: Point, tB: Point): CornerSplit | null {
  if (Math.hypot(tA.x - tB.x, tA.y - tB.y) < 1e-9) return null;
  // The bisector's ray out through the miter: it leans forward along both tangents' difference.
  const out = unit(tA.x - tB.x, tA.y - tB.y);
  const sA = Math.sign(-cross(out.x, out.y, tA.x, tA.y));
  if (Math.abs(cross(out.x, out.y, tA.x, tA.y)) < 1e-9) return null;
  const across = (s: number): Point => ({ x: -out.y * s, y: out.x * s });
  const back = { x: -out.x, y: -out.y };
  const half = (s: number) => {
    const n = across(s);
    return poly(c, back, { x: back.x + n.x, y: back.y + n.y }, { x: out.x + n.x, y: out.y + n.y }, out);
  };
  // Along a leg's butt end, toward its own side of the bisector.
  const butt = (t: Point, s: number): Point => {
    const n = { x: -t.y, y: t.x };
    return Math.sign(cross(out.x, out.y, n.x, n.y)) === s ? n : { x: -n.x, y: -n.y };
  };
  const wedge = (t: Point, s: number) => {
    const b = butt(t, s);
    return poly(c, b, { x: b.x + out.x, y: b.y + out.y }, out);
  };
  return {
    sideA: half(sA),
    sideB: half(-sA),
    wedgeA: wedge(tA, sA),
    wedgeB: wedge(tB, -sA),
    side: (p) => sA * cross(out.x, out.y, p.x - c.x, p.y - c.y),
  };
}

/** How far from `c` the first of `points`, walked outward along a leg, lies on the side `sign` names; Infinity if none.
 *  The split holds only nearer than that, where neither leg has come back across the bisector. */
export function reachBefore(c: Point, points: readonly Point[], side: (p: Point) => number, sign: number): number {
  for (const p of points) {
    const d = Math.hypot(p.x - c.x, p.y - c.y);
    if (d > 1e-6 && side(p) * sign > 0) return d;
  }
  return Infinity;
}
