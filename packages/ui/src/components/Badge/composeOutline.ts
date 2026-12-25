import { lerp, trimNumber, wrapPositive } from '@weasel-js/geom';
import type { BaseSampler, PerimeterPoint } from './bases/types';
import { findCornerLoops, inLoop } from './cornerLoops';
import { EFFECTS, effectParams, type BadgeEffectSpec } from './effects';
import { BREAK_SIDE, insetLimit, lastAtOrBefore, sortedBreaks, stationsOf, tangentSpan } from './outlineStations';
import { registryEntry } from './registryEntry';

/** How many points a composed outline is drawn with, evenly spaced along its length, beside its breaks. */
export const OUTLINE_SAMPLES = 600;
const SAMPLES = OUTLINE_SAMPLES;

interface Box { width: number; height: number }
type Pt = { x: number; y: number };

/** A rectangle inside a box, in CSS px from the box's top left. */
export interface Held { left: number; top: number; right: number; bottom: number }

function pathThrough(pts: readonly Pt[]): string {
  let d = '';
  for (let i = 0; i < pts.length; i++) d += `${i === 0 ? 'M' : ' L'} ${trimNumber(pts[i].x, 3)} ${trimNumber(pts[i].y, 3)}`;
  return `${d} Z`;
}

function closedPath(at: (sCss: number) => Pt, stations: readonly number[]): string {
  return pathThrough(stations.map(at));
}

/** Each base's `insetLimit` at its stations, by the box it was drawn for: a base is rebuilt only when its box changes. */
const LIMITS = new WeakMap<BaseSampler, { width: number; height: number; stations: number[]; limits: number[] }>();

/** `insetLimit` at each station of `base`, against the base drawn through them, less the station's own two edges. */
function stationLimits(base: BaseSampler, box: Box) {
  const kept = LIMITS.get(base);
  if (kept && kept.width === box.width && kept.height === box.height) return kept;
  const kx = box.width / 100;
  const ky = box.height / 100;
  const stations = stationsOf(base, SAMPLES);
  const at = stations.map((s) => base.perimeterAt(s));
  const poly = at.map((p) => ({ x: p.x * kx, y: p.y * ky }));
  const n = stations.length;
  const limits = at.map((p, k) => insetLimit(poly, poly[k], { x: -p.nx, y: -p.ny }, [(k - 1 + n) % n, k]));
  const made = { width: box.width, height: box.height, stations, limits };
  LIMITS.set(base, made);
  return made;
}

/**
 * How far in, in CSS px, the point of `base` at arc length `s` may move along its inward normal:
 * `insetLimit` at the stations either side, read straight across, as it runs along a straight side.
 * Built on first use, since only inward moves ask.
 */
function inwardLimit(base: BaseSampler, box: Box): (s: number) => number {
  let table: { stations: number[]; limits: number[] } | null = null;
  return (s) => {
    table ??= stationLimits(base, box);
    const { stations, limits } = table;
    const n = stations.length;
    const k = (lastAtOrBefore(stations, s) + n) % n;
    const j = (k + 1) % n;
    const from = stations[k];
    const span = wrapPositive(stations[j] - from, base.totalCss) || base.totalCss;
    const a = limits[k];
    const b = limits[j];
    if (!Number.isFinite(a) || !Number.isFinite(b)) return Math.min(a, b);
    return lerp(a, b, wrapPositive(s - from, base.totalCss) / span);
  };
}

interface Moved { pt: PerimeterPoint; dx: number; dy: number }

/**
 * Where `bloat` and every perimeter-warping effect move the point of `base` at arc length `s`, in
 * CSS px, with the point itself, and where the effects turn the outline sharply. Each effect's
 * offset is summed, so stacked effects compose additively, and a net inward move stops at
 * `inwardLimit`, so the outline is never pushed through itself. Null when nothing moves the outline.
 */
function displacer(base: BaseSampler, effects: readonly BadgeEffectSpec[] | undefined, bloatCss: number, phase: number, box: Box) {
  const totalCss = base.totalCss;
  const offsetMods = (effects ?? []).flatMap((eff) => {
    const mod = registryEntry(EFFECTS, eff.type);
    if (!mod?.offsetAt) return [];
    return [{ offsetAt: mod.offsetAt, breaksAt: mod.breaksAt, ctx: { params: effectParams(eff), phase, totalCss, perimeterAt: base.perimeterAt } }];
  });
  if (offsetMods.length === 0 && bloatCss === 0) return null;
  const limit = inwardLimit(base, box);
  const at = (sm: number): Moved => {
    const pt = base.perimeterAt(sm);
    let dx = pt.nx * bloatCss;
    let dy = pt.ny * bloatCss;
    for (const m of offsetMods) {
      const o = m.offsetAt(sm, m.ctx);
      dx += o.dx;
      dy += o.dy;
    }
    const inward = -(dx * pt.nx + dy * pt.ny);
    if (inward > 0) {
      const most = limit(sm);
      if (inward > most) {
        dx *= most / inward;
        dy *= most / inward;
      }
    }
    return { pt, dx, dy };
  };
  const breaks = sortedBreaks([...base.breaks, ...offsetMods.flatMap((m) => m.breaksAt?.(m.ctx) ?? [])], totalCss);
  return { at, breaks };
}

/**
 * How far, in CSS px, `bloat` and the effects move any point of `base`'s outline that they move
 * toward content: the clearance content needs from `base` to stay inside the composed outline.
 * A point counts when it moves inward, wherever it is, since an effect that crawls carries its
 * inward moves along the whole outline. A point moved outward counts when it lands on `held`,
 * the part of `box` the content takes up, as one does that crosses a notch narrower than the
 * distance it moves.
 */
export function inwardReach(base: BaseSampler, effects: readonly BadgeEffectSpec[] | undefined, bloatCss: number, box: Box, held: Held): number {
  const moved = displacer(base, effects, bloatCss, 0, box);
  if (!moved) return 0;
  let reach = 0;
  for (const s of stationsOf({ totalCss: base.totalCss, breaks: moved.breaks }, SAMPLES)) {
    const { pt, dx, dy } = moved.at(s);
    const far = Math.hypot(dx, dy);
    if (far <= reach) continue;
    const x = (pt.x / 100) * box.width + dx;
    const y = (pt.y / 100) * box.height + dy;
    const lands = x > held.left && x < held.right && y > held.top && y < held.bottom;
    if (lands || dx * pt.nx + dy * pt.ny < 0) reach = far;
  }
  return reach;
}

/** The base outline with `bloat` and every perimeter-warping effect applied. */
export function composeOutline(
  base: BaseSampler,
  effects: readonly BadgeEffectSpec[] | undefined,
  bloatCss: number,
  box: Box,
  phase: number,
): BaseSampler {
  const moved = displacer(base, effects, bloatCss, phase, box);
  if (!moved) return base;
  const sx = 100 / box.width;
  const sy = 100 / box.height;
  const totalCss = base.totalCss;
  const rawXY = (sCss: number): Pt => {
    const { pt, dx, dy } = moved.at(wrapPositive(sCss, totalCss));
    return { x: pt.x + dx * sx, y: pt.y + dy * sy };
  };
  const stations = stationsOf({ totalCss, breaks: moved.breaks }, SAMPLES);
  const raw = stations.map(rawXY);
  const moves = stations.map((s) => {
    const { dx, dy } = moved.at(s);
    return Math.hypot(dx, dy);
  });
  const loops = findCornerLoops(base, stations, raw, moves, totalCss / SAMPLES);
  const warpedXY = (sCss: number): Pt => {
    for (const loop of loops) if (inLoop(loop, sCss, totalCss)) return loop.at;
    return rawXY(sCss);
  };
  const breaks = loops.length === 0 ? moved.breaks : sortedBreaks([...moved.breaks, ...loops.flatMap((l) => [l.from, l.to])], totalCss);
  // The normal is recomputed from the warped tangent, so decorations follow the actual bumpy
  // outline; the tangent stops at breaks, so a corner's two sides each keep their own.
  const perimeterAt = (s: number): PerimeterPoint => {
    const sm = wrapPositive(s, totalCss);
    const pt = warpedXY(sm);
    const [from, to] = tangentSpan(sm, breaks, totalCss, totalCss / (SAMPLES * 2));
    const wA = warpedXY(from);
    const wB = warpedXY(to);
    // Convert finite-difference tangent back to "CSS px" by un-scaling per-axis.
    const tx = (wB.x - wA.x) / sx;
    const ty = (wB.y - wA.y) / sy;
    const tl = Math.hypot(tx, ty);
    // A point a corner's crossing swallowed has no tangent of its own: it keeps its base normal.
    if (tl < 1e-9) {
      const b = base.perimeterAt(sm);
      return { x: pt.x, y: pt.y, nx: b.nx, ny: b.ny };
    }
    // Outward normal: clockwise rotation of tangent, in CSS space. Call sites multiply nx/ny
    // by sx/sy, the convention base perimeters use.
    return { x: pt.x, y: pt.y, nx: ty / tl, ny: -tx / tl };
  };
  const bodyPath = closedPath((s) => warpedXY(s), stations);
  return { bodyPath, perimeterAt, totalCss, breaks };
}

/** The most a focus ring's round join at a corner turns between two of its points, in radians. */
const JOIN_STEP = Math.PI / 12;

/**
 * `outline` pushed `offsetCss` px outward along its normals: the path a focus ring follows. Round a
 * corner that turns outward the ring sweeps from one side's normal to the other's, as an outline
 * stroke's round join does, so it keeps its distance from the tip.
 */
export function offsetOutline(outline: BaseSampler, offsetCss: number, box: Box): string {
  const sx = 100 / box.width;
  const sy = 100 / box.height;
  const stations = stationsOf(outline, SAMPLES);
  const at = stations.map((s) => outline.perimeterAt(s));
  const pts: Pt[] = [];
  const pushed = (p: PerimeterPoint, nx: number, ny: number) => pts.push({ x: p.x + nx * offsetCss * sx, y: p.y + ny * offsetCss * sy });
  at.forEach((pt, i) => {
    const prev = at[(i - 1 + at.length) % at.length];
    // The station just past a break: the corner's leaving side.
    if (wrapPositive(stations[i] - stations[(i - 1 + at.length) % at.length], outline.totalCss) <= BREAK_SIDE * 1.01) {
      const turn = Math.atan2(prev.nx * pt.ny - prev.ny * pt.nx, prev.nx * pt.nx + prev.ny * pt.ny);
      const from = Math.atan2(prev.ny, prev.nx);
      const steps = turn > 0 ? Math.ceil(turn / JOIN_STEP) : 0;
      for (let k = 1; k < steps; k++) pushed(pt, Math.cos(from + (turn * k) / steps), Math.sin(from + (turn * k) / steps));
    }
    pushed(pt, pt.nx, pt.ny);
  });
  const body = at.map((p) => ({ x: p.x / sx, y: p.y / sy }));
  const ring = settleFolds(pts.map((p) => ({ x: p.x / sx, y: p.y / sy })), body, offsetCss);
  return pathThrough(ring.map((p) => ({ x: p.x * sx, y: p.y * sy })));
}

/** The point of the closed polyline `poly` nearest `p`, its distance, and the outward normal of the side it lies on. */
function nearestOn(p: Pt, poly: readonly Pt[]): { q: Pt; dist: number; nx: number; ny: number } {
  let best = { q: poly[0], dist: Infinity, nx: 0, ny: -1 };
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (Math.min(a.x, b.x) - p.x > best.dist || p.x - Math.max(a.x, b.x) > best.dist) continue;
    if (Math.min(a.y, b.y) - p.y > best.dist || p.y - Math.max(a.y, b.y) > best.dist) continue;
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const l2 = ex * ex + ey * ey;
    if (l2 === 0) continue;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / l2));
    const q = { x: a.x + t * ex, y: a.y + t * ey };
    const dist = Math.hypot(p.x - q.x, p.y - q.y);
    if (dist < best.dist) best = { q, dist, nx: ey / Math.sqrt(l2), ny: -ex / Math.sqrt(l2) };
  }
  return best;
}

/** Whether `p` lies inside the closed polyline `poly`, by the even-odd rule. */
function insideOf(p: Pt, poly: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Enough rounds for a point in a fold to settle where the two sides' offsets meet. */
const SETTLE_ROUNDS = 16;

/**
 * `ring`, each point pushed `offset` out from `body` along its own normal, with every point that came
 * closer to `body` than `offset` moved out to `offset` from the part of `body` it is nearest. Where the
 * outline turns inward, the pushes either side of the turn cross and fold back toward it, and a point
 * near a turn can sit on the far side's edge; settled, the fold's points gather where the two sides'
 * offsets meet. All in CSS px.
 */
function settleFolds(ring: readonly Pt[], body: readonly Pt[], offset: number): Pt[] {
  return ring.map((start) => {
    let p = start;
    for (let round = 0; round < SETTLE_ROUNDS; round++) {
      const { q, dist, nx, ny } = nearestOn(p, body);
      if (dist >= offset - 1e-9) return p;
      // Away from the nearest point, or along that side's own normal where the point is on it or inside.
      const [ux, uy] = dist > 1e-9 && !insideOf(p, body) ? [(p.x - q.x) / dist, (p.y - q.y) / dist] : [nx, ny];
      p = { x: q.x + ux * offset, y: q.y + uy * offset };
    }
    return p;
  });
}

/** A box around `outline`, in its own viewBox units, grown by `margin` on every side and never smaller than the viewBox's. */
export function outlineRegion(outline: BaseSampler, margin: number): { x: number; y: number; width: number; height: number } {
  let minX = 0, minY = 0, maxX = 100, maxY = 100;
  for (const s of stationsOf(outline, SAMPLES)) {
    const p = outline.perimeterAt(s);
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { x: minX - margin, y: minY - margin, width: maxX - minX + 2 * margin, height: maxY - minY + 2 * margin };
}
