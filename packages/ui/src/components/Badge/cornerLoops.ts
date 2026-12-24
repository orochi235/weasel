import { lerp, wrapPositive } from '@weasel-js/geom';
import type { BaseSampler } from './bases/types';
import { BREAK_SIDE } from './outlineStations';

type Pt = { x: number; y: number };

/** A stretch of a composed outline whose two sides of a corner crossed: every point in it answers `at`. */
export interface CornerLoop {
  /** Arc length where the stretch starts; `to` is past it, and may run past the outline's length. */
  from: number;
  to: number;
  at: Pt;
}

/** Closer than this, in viewBox units, two sides touch: both sides of a corner held to its bisector run along it together. */
const TOUCH = 1e-6;

/** The fraction along `a0 a1` nearest `p`, when `p` lies within `TOUCH` of it. */
function touching(p: Pt, a0: Pt, a1: Pt): number | null {
  const rx = a1.x - a0.x;
  const ry = a1.y - a0.y;
  const l2 = rx * rx + ry * ry;
  const u = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a0.x) * rx + (p.y - a0.y) * ry) / l2)) : 0;
  return Math.hypot(a0.x + u * rx - p.x, a0.y + u * ry - p.y) < TOUCH ? u : null;
}

/**
 * Where segments `a0 a1` and `b0 b1` cross or touch, as the fraction along each, as far along both
 * as they meet; null when they do not.
 */
function crossing(a0: Pt, a1: Pt, b0: Pt, b1: Pt): { u: number; v: number } | null {
  const rx = a1.x - a0.x;
  const ry = a1.y - a0.y;
  const qx = b1.x - b0.x;
  const qy = b1.y - b0.y;
  const den = rx * qy - ry * qx;
  if (den !== 0) {
    const wx = b0.x - a0.x;
    const wy = b0.y - a0.y;
    const u = (wx * qy - wy * qx) / den;
    const v = (wx * ry - wy * rx) / den;
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return { u, v };
  }
  const vb = touching(a1, b0, b1);
  if (vb !== null) return { u: 1, v: vb };
  const ua = touching(b1, a0, a1);
  return ua !== null ? { u: ua, v: 1 } : null;
}

/** One side of a corner, walked away from it: station arc lengths, unwrapped, and their points. */
interface CornerSide {
  s: readonly number[];
  pts: readonly Pt[];
}

/**
 * Where the two sides of a corner, each walked away from it, cross: the crossing farthest along
 * the two together, so the whole loop between it and the corner is cut off. Null when they do not
 * cross, as at a corner moved outward or not moved at all.
 */
function cornerLoop(before: CornerSide, after: CornerSide): CornerLoop | null {
  let best: { i: number; j: number; u: number; v: number } | null = null;
  for (let i = 0; i + 1 < before.pts.length; i++) {
    for (let j = 0; j + 1 < after.pts.length; j++) {
      if (best && i + j <= best.i + best.j) continue;
      const hit = crossing(before.pts[i], before.pts[i + 1], after.pts[j], after.pts[j + 1]);
      if (!hit) continue;
      // Two sides that meet only at the corner itself loop round nothing.
      if (i === 0 && j === 0 && hit.u < 1e-9 && hit.v < 1e-9) continue;
      best = { i, j, ...hit };
    }
  }
  if (!best) return null;
  const { i, j, u, v } = best;
  const a0 = before.pts[i];
  const a1 = before.pts[i + 1];
  return {
    from: lerp(before.s[i], before.s[i + 1], u),
    to: lerp(after.s[j], after.s[j + 1], v),
    at: { x: lerp(a0.x, a1.x, u), y: lerp(a0.y, a1.y, u) },
  };
}

/** Whether arc length `s` lies in `loop`, on an outline `total` long. */
export function inLoop(loop: CornerLoop, s: number, total: number): boolean {
  for (const k of [-1, 0, 1]) {
    const t = s + k * total;
    if (t >= loop.from && t <= loop.to) return true;
  }
  return false;
}

/**
 * The stations on each side of the base corner at `stations[at]`, walked away from it as far as a
 * move of `reach` CSS px could carry the corner's two sides into each other, and no further than the
 * neighboring corners.
 */
function cornerSides(stations: readonly number[], pts: readonly Pt[], at: number, total: number, span: { back: number; ahead: number }): [CornerSide, CornerSide] {
  const n = stations.length;
  const side = (dir: 1 | -1, start: number, most: number): CornerSide => {
    const s: number[] = [];
    const out: Pt[] = [];
    const origin = stations[start];
    for (let k = 0; k < n; k++) {
      const i = (((start + dir * k) % n) + n) % n;
      const off = dir * wrapPositive(dir * (stations[i] - origin), total);
      if (k > 0 && Math.abs(off) > most) break;
      s.push(origin + off);
      out.push(pts[i]);
    }
    return { s, pts: out };
  };
  return [side(-1, at, span.back), side(1, (at + 1) % n, span.ahead)];
}

/**
 * Where the moved sides of each sharp corner of `base` cross, so the loop between them can be cut
 * off: `pts` are the moved points at `stations`, `moves` how far each moved, in CSS px.
 */
export function findCornerLoops(base: BaseSampler, stations: readonly number[], pts: readonly Pt[], moves: readonly number[], gridStep: number): CornerLoop[] {
  const cut = [...pts];
  const total = base.totalCss;
  const corners = base.breaks;
  if (corners.length === 0) return [];
  const most = Math.max(...moves);
  if (most === 0) return [];
  const loops: CornerLoop[] = [];
  const nearest = (b: number) => {
    let best = 0;
    for (let i = 1; i < stations.length; i++) if (Math.abs(stations[i] - b) < Math.abs(stations[best] - b)) best = i;
    return best;
  };
  for (let c = 0; c < corners.length; c++) {
    const b = corners[c];
    const back = wrapPositive(b - corners[(c - 1 + corners.length) % corners.length], total) || total;
    const ahead = wrapPositive(corners[(c + 1) % corners.length] - b, total) || total;
    const nIn = base.perimeterAt(b);
    const nOut = base.perimeterAt(b + BREAK_SIDE);
    const half = Math.acos(Math.max(-1, Math.min(1, nIn.nx * nOut.nx + nIn.ny * nOut.ny))) / 2;
    // Uneven moves, a bite beside the corner, can carry the crossing past where an even inset puts it.
    const reach = 2 * most * Math.max(1, Math.tan(Math.min(half, 1.5))) + 4 * gridStep;
    const [before, after] = cornerSides(stations, cut, nearest(b), total, { back: Math.min(back, reach), ahead: Math.min(ahead, reach) });
    const loop = cornerLoop(before, after);
    if (!loop) continue;
    loops.push(loop);
    // A later corner's sides are walked as this cut leaves them.
    for (let i = 0; i < stations.length; i++) if (inLoop(loop, stations[i], total)) cut[i] = loop.at;
  }
  return loops;
}
