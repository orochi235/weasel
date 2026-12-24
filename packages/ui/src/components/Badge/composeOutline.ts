import { trimNumber, wrapPositive } from '@weasel-js/geom';
import type { BaseSampler, PerimeterPoint } from './bases/types';
import { EFFECTS, effectParams, type BadgeEffectSpec } from './effects';
import { sortedBreaks, stationsOf, tangentSpan } from './outlineStations';
import { registryEntry } from './registryEntry';

/** How many points a composed outline is drawn with, evenly spaced along its length, beside its breaks. */
export const OUTLINE_SAMPLES = 600;
const SAMPLES = OUTLINE_SAMPLES;

interface Box { width: number; height: number }
type Pt = { x: number; y: number };

/** A rectangle inside a box, in CSS px from the box's top left. */
export interface Held { left: number; top: number; right: number; bottom: number }

function closedPath(at: (sCss: number) => Pt, stations: readonly number[]): string {
  let d = '';
  for (let i = 0; i < stations.length; i++) {
    const p = at(stations[i]);
    d += `${i === 0 ? 'M' : ' L'} ${trimNumber(p.x, 3)} ${trimNumber(p.y, 3)}`;
  }
  return `${d} Z`;
}

interface Moved { pt: PerimeterPoint; dx: number; dy: number }

/**
 * Where `bloat` and every perimeter-warping effect move the point of `base` at arc length `s`, in
 * CSS px, with the point itself, and where the effects turn the outline sharply. Each effect's
 * offset is summed, so stacked effects compose additively, and a net inward move stops at
 * `inwardLimit`, so the outline is never pushed through itself. Null when nothing moves the outline.
 */
function displacer(base: BaseSampler, effects: readonly BadgeEffectSpec[] | undefined, bloatCss: number, phase: number) {
  const totalCss = base.totalCss;
  const offsetMods = (effects ?? []).flatMap((eff) => {
    const mod = registryEntry(EFFECTS, eff.type);
    if (!mod?.offsetAt) return [];
    return [{ offsetAt: mod.offsetAt, breaksAt: mod.breaksAt, ctx: { params: effectParams(eff), phase, totalCss, perimeterAt: base.perimeterAt } }];
  });
  if (offsetMods.length === 0 && bloatCss === 0) return null;
  const at = (sm: number): Moved => {
    const pt = base.perimeterAt(sm);
    let dx = pt.nx * bloatCss;
    let dy = pt.ny * bloatCss;
    for (const m of offsetMods) {
      const o = m.offsetAt(sm, m.ctx);
      dx += o.dx;
      dy += o.dy;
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
  const moved = displacer(base, effects, bloatCss, 0);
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
  const moved = displacer(base, effects, bloatCss, phase);
  if (!moved) return base;
  const sx = 100 / box.width;
  const sy = 100 / box.height;
  const totalCss = base.totalCss;
  const warpedXY = (sCss: number): Pt => {
    const { pt, dx, dy } = moved.at(wrapPositive(sCss, totalCss));
    return { x: pt.x + dx * sx, y: pt.y + dy * sy };
  };
  const breaks = moved.breaks;
  const stations = stationsOf({ totalCss, breaks }, SAMPLES);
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
    const tl = Math.hypot(tx, ty) || 1;
    // Outward normal: clockwise rotation of tangent, in CSS space. Call sites multiply nx/ny
    // by sx/sy, the convention base perimeters use.
    return { x: pt.x, y: pt.y, nx: ty / tl, ny: -tx / tl };
  };
  const bodyPath = closedPath(warpedXY, stations);
  return { bodyPath, perimeterAt, totalCss, breaks };
}

/** `outline` pushed `offsetCss` px outward along its normals: the path a focus ring follows. */
export function offsetOutline(outline: BaseSampler, offsetCss: number, box: Box): string {
  const sx = 100 / box.width;
  const sy = 100 / box.height;
  return closedPath((s) => {
    const pt = outline.perimeterAt(s);
    return { x: pt.x + pt.nx * offsetCss * sx, y: pt.y + pt.ny * offsetCss * sy };
  }, stationsOf(outline, SAMPLES));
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
