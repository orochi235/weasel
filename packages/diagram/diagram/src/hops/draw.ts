/**
 * A connector's route drawn with its hops: each one a half circle in place of
 * the stretch of route it spans.
 */
import { PathBuilder, polylineFromPoints, type Path } from '@weasel-js/geom';
import type { Vec2 } from '@weasel-js/core/math';
import type { EdgeHop } from './types';

/** How far off its route a hop may lie and still draw. */
const ON_ROUTE = 0.5;

/** How far a hop may overrun its segment, or the hop before it, and still
 *  draw: past what rounding a stored hop to 0.001 can move it. */
const SLACK = 0.01;

/** The most rounding a stored hop to 0.001 moves it. */
const ROUNDING = 0.001;

/** The control distance that makes a cubic a quarter circle, per unit radius. */
const KAPPA = 0.5523;

/** `points` without the vertices a route runs straight through, repeats
 *  included: what is left is one point per bend, so a hop near a vertex
 *  that is no bend still fits. Hops are found and drawn on these runs. */
export function straightRuns(points: readonly Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last !== undefined && last.x === p.x && last.y === p.y) continue;
    const before = out[out.length - 2];
    if (before !== undefined && last !== undefined) {
      const ux = last.x - before.x;
      const uy = last.y - before.y;
      const vx = p.x - last.x;
      const vy = p.y - last.y;
      const straight = Math.abs(ux * vy - uy * vx) <= 1e-9 * Math.hypot(ux, uy) * Math.hypot(vx, vy) && ux * vx + uy * vy > 0;
      if (straight) out.pop();
    }
    out.push(p);
  }
  return out;
}

/** A hop placed on one segment: its center `t` units along it. */
interface Placed {
  t: number;
  r: number;
}

/** The side a hop bulges to: −y on a horizontal run and −x on a vertical one,
 *  whichever way it travels, so every hop on a page bulges alike; else the
 *  left of travel. */
function bulge(u: Vec2): Vec2 {
  if (Math.abs(u.y) < 1e-9) return { x: 0, y: -1 };
  if (Math.abs(u.x) < 1e-9) return { x: -1, y: 0 };
  return { x: u.y, y: -u.x };
}

/** Where `hop` falls on segment `a`–`b`, with how far off it lies; null where it is too far off or does not fit. */
function placeOn(a: Vec2, b: Vec2, hop: EdgeHop): (Placed & { off: number }) | null {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len === 0) return null;
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  const dx = hop.at.x - a.x;
  const dy = hop.at.y - a.y;
  const t = dx * ux + dy * uy;
  const off = Math.abs(dx * uy - dy * ux);
  return off > ON_ROUTE || t - hop.r < -SLACK || t + hop.r > len + SLACK ? null : { t, r: hop.r, off };
}

const clear = (p: Placed, q: Placed): boolean => Math.abs(p.t - q.t) >= p.r + q.r - SLACK;

/** Each segment of `points` with the hops drawn on it, by distance along it.
 *  A hop draws once, on the segment it lies nearest; of segments equally near,
 *  as where a route doubles back on itself, on one with no hop there yet. */
function placeHops(points: readonly Vec2[], hops: readonly EdgeHop[]): Placed[][] {
  const placed: Placed[][] = points.slice(1).map(() => []);
  for (const hop of hops) {
    const fits = placed.flatMap((on, i) => {
      const at = placeOn(points[i]!, points[i + 1]!, hop);
      return at === null ? [] : [{ on, at }];
    });
    const least = Math.min(...fits.map(({ at }) => at.off));
    const nearest = fits.filter(({ at }) => at.off <= least + ROUNDING);
    const spot = nearest.find(({ on, at }) => on.every((p) => clear(p, at))) ?? nearest[0];
    spot?.on.push(spot.at);
  }
  return placed.map(inOrder);
}

/** `found` by distance along its segment, without any that overlaps the one before it. */
function inOrder(found: readonly Placed[]): Placed[] {
  const out: Placed[] = [];
  for (const p of [...found].sort((m, n) => m.t - n.t)) {
    const last = out[out.length - 1];
    if (last === undefined || clear(p, last)) out.push(p);
  }
  return out;
}

/**
 * The open path through `points`, bowing over each of `hops` in a half circle
 * of its radius, once each, on the segment it lies nearest. A hop more than half a unit off the route, or too near a bend
 * or an end for its half circle to fit on one segment, is stale and does not
 * draw; nor does one overlapping the hop before it.
 */
export function withHops(route: readonly Vec2[], hops: readonly EdgeHop[]): Path {
  const b = new PathBuilder();
  if (route.length === 0 || hops.length === 0) return polylineFromPoints(route);
  const points = straightRuns(route);
  const placed = placeHops(points, hops);
  const first = points[0]!;
  b.moveTo(first.x, first.y);
  let arcs = 0;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1]!;
    const q = points[i]!;
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    const u = len === 0 ? { x: 1, y: 0 } : { x: (q.x - p.x) / len, y: (q.y - p.y) / len };
    const n = bulge(u);
    for (const { t, r } of placed[i - 1]!) {
      const c = { x: p.x + u.x * t, y: p.y + u.y * t };
      const top = { x: c.x + n.x * r, y: c.y + n.y * r };
      const k = KAPPA * r;
      b.lineTo(c.x - u.x * r, c.y - u.y * r);
      b.curveTo(c.x - u.x * r + n.x * k, c.y - u.y * r + n.y * k, top.x - u.x * k, top.y - u.y * k, top.x, top.y);
      b.curveTo(top.x + u.x * k, top.y + u.y * k, c.x + u.x * r + n.x * k, c.y + u.y * r + n.y * k, c.x + u.x * r, c.y + u.y * r);
      arcs++;
    }
    b.lineTo(q.x, q.y);
  }
  return arcs === 0 ? polylineFromPoints(route) : b.build();
}
