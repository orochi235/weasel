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
    return [{ offsetAt: mod.offsetAt, breaksAt: mod.breaksAt, stationsAt: mod.stationsAt, ctx: { params: effectParams(eff), phase, totalCss, perimeterAt: base.perimeterAt } }];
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
  const stations = sortedBreaks([
    ...base.stations ?? [],
    ...offsetMods.flatMap((m) => m.stationsAt?.(m.ctx, totalCss / SAMPLES) ?? []),
  ], totalCss);
  return { at, breaks, stations };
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
  for (const s of stationsOf({ totalCss: base.totalCss, breaks: moved.breaks, stations: moved.stations }, SAMPLES)) {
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
  const stations = stationsOf({ totalCss, breaks: moved.breaks, stations: moved.stations }, SAMPLES);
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
  return { bodyPath, perimeterAt, totalCss, breaks, stations: moved.stations };
}

/** How many points a focus ring reads the outline it keeps its distance from at, beside the outline's breaks. */
const BODY_SAMPLES = SAMPLES * 2;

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
  // Read finer than the ring is pushed from: a corner too slight to be a break falls between stations, and the ring
  // would be measured against the chord cutting it.
  const body = stationsOf(outline, BODY_SAMPLES).map((s) => {
    const p = outline.perimeterAt(s);
    return { x: p.x / sx, y: p.y / sy };
  });
  const ring = bridgeFolds(pts.map((p) => ({ x: p.x / sx, y: p.y / sy })), body, offsetCss);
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

/** How far `p` is outside the closed polyline `poly`, in CSS px: negative inside it. */
function signedDistance(p: Pt, poly: readonly Pt[]): number {
  const { dist } = nearestOn(p, poly);
  return insideOf(p, poly) ? -dist : dist;
}

/** The most steps a bridging point takes outward; each closes the gap it measured, so few are ever taken. */
const PUSH_STEPS = 64;
/** CSS px between the points that bridge a fold. */
const BRIDGE_STEP = 0.5;

/** `p` moved along the unit `n` until it is at least `offset` outside `body`, in CSS px. */
function pushOut(p: Pt, n: Pt, body: readonly Pt[], offset: number): Pt {
  let q = p;
  for (let i = 0; i < PUSH_STEPS; i++) {
    const out = signedDistance(q, body);
    if (out >= offset - 1e-9) break;
    // Distance changes no faster than the point moves, so a step of the shortfall never passes the ring's line.
    const step = offset - out;
    q = { x: q.x + n.x * step, y: q.y + n.y * step };
  }
  return q;
}

/**
 * `ring`, each point pushed `offset` out from `body` along its normal, less every point that came
 * closer to `body` than `offset` or crossed into it: where the outline turns inward, or a notch is
 * narrower than the ring is wide, the pushes either side cross and fold back toward the body. Each
 * fold is bridged by points along the chord across it, each pushed out along the chord's own outward
 * normal until it keeps its distance, so the ring runs round the notch's mouth. All in CSS px; `ring`
 * runs clockwise, as the body does.
 */
function bridgeFolds(ring: readonly Pt[], body: readonly Pt[], offset: number): Pt[] {
  const n = ring.length;
  const kept = ring.map((p) => signedDistance(p, body) >= offset - 1e-9);
  const first = kept.indexOf(true);
  if (first < 0) return [...ring];
  if (kept.every(Boolean)) return refined(ring, body, offset);
  const out: Pt[] = [];
  for (let k = 0; k < n; k++) {
    const i = (first + k) % n;
    if (!kept[i]) continue;
    out.push(ring[i]);
    if (kept[(i + 1) % n]) continue;
    let j = (i + 1) % n;
    while (!kept[j]) j = (j + 1) % n;
    const a = ring[i];
    const b = ring[j];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1e-9) continue;
    const normal = { x: (b.y - a.y) / len, y: -(b.x - a.x) / len };
    const count = Math.min(256, Math.ceil(len / BRIDGE_STEP));
    for (let m = 1; m < count; m++) {
      const t = m / count;
      out.push(pushOut({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }, normal, body, offset));
    }
  }
  return refined(out, body, offset);
}

/** How much nearer than the offset a straight piece of the ring may come, in CSS px. */
const REFINE_SLACK = 0.004;
/** The most times a piece of the ring is split, the shortest piece split, in CSS px, and where along it a piece is tried. */
const REFINE_DEPTH = 10;
const REFINE_SHORTEST = 0.005;
const REFINE_AT = [0.25, 0.5, 0.75];

/**
 * `ring` with a point added, pushed out to `offset`, where each straight piece comes nearer `body`
 * than that, as a piece cutting across a round corner's arc does, and so on in the pieces either
 * side, so the whole ring keeps its distance and not only its points. All in CSS px.
 */
function refined(ring: readonly Pt[], body: readonly Pt[], offset: number): Pt[] {
  const out: Pt[] = [];
  const split = (a: Pt, b: Pt, depth: number) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (depth >= REFINE_DEPTH || len < REFINE_SHORTEST) return;
    // Tried at its quarters: past a corner of the body the piece comes nearest wherever the corner sits along it.
    let worst = { at: a, gap: Infinity };
    for (const t of REFINE_AT) {
      const at = { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
      const gap = signedDistance(at, body);
      if (gap < worst.gap) worst = { at, gap };
    }
    if (worst.gap >= offset - REFINE_SLACK) return;
    const m = pushOut(worst.at, { x: (b.y - a.y) / len, y: -(b.x - a.x) / len }, body, offset);
    split(a, m, depth + 1);
    out.push(m);
    split(m, b, depth + 1);
  };
  ring.forEach((a, i) => {
    out.push(a);
    split(a, ring[(i + 1) % ring.length], 0);
  });
  return out;
}

type OutlineBox = { x: number; y: number; width: number; height: number };

/** The bounds of the sampled silhouette in viewBox units. */
export function outlineBounds(outline: BaseSampler): OutlineBox {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of stationsOf(outline, SAMPLES)) {
    const { x, y } = outline.perimeterAt(s);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** A box around `outline`, in its own viewBox units, grown by `margin` on every side and never smaller than the viewBox's. */
export function outlineRegion(outline: BaseSampler, margin: number): OutlineBox {
  const bounds = outlineBounds(outline);
  const x = Math.min(0, bounds.x);
  const y = Math.min(0, bounds.y);
  const right = Math.max(100, bounds.x + bounds.width);
  const bottom = Math.max(100, bounds.y + bounds.height);
  return { x: x - margin, y: y - margin, width: right - x + 2 * margin, height: bottom - y + 2 * margin };
}
