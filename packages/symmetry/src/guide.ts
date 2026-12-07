import { transformPoint, ellipsePath, linePath, rectPath, type Path, type Point } from '@weasel-js/geom';
import {
  viewToTransform, worldToScreen, type DrawCommand, type LayerHit, type RenderLayer, type View,
} from '@weasel-js/core';
import { SYMMETRY_KINDS, wallpaperLattice, wedges, type SymmetrySpec } from './kinds';

/** The guide layer's id. */
export const SYMMETRY_GUIDE_ID = 'weasel-symmetry-guide';
/** The affordance kind a press on one of the guide's handles arrives as. */
export const SYMMETRY_HANDLE_KIND = `layer:${SYMMETRY_GUIDE_ID}`;

/** Which handle a press took: the center, the knob that turns the axis, the
 *  end of a repeat's or a wallpaper's first step, or a wallpaper's first row. */
export type SymmetryHandle = 'center' | 'angle' | 'step' | 'row';

/** What a press on a handle carries to the drag action. */
export interface SymmetryHandlePress {
  handle: SymmetryHandle;
  group: string;
}

/** How the guide looks. Sizes are screen pixels. */
export interface SymmetryGuideStyle {
  color?: string;
  /** Spokes and repeat ticks, which say where copies go rather than what reflects. */
  faintColor?: string;
  handleRadiusPx?: number;
  /** How far from a handle a press still takes it. */
  hitRadiusPx?: number;
  /** How far from the center the angle knob sits, at least: it moves further
   *  out when the group's contents reach past it. */
  knobDistancePx?: number;
}

/** What the guide draws: the active group's spec and center, or null for none.
 *  `reach` is the world distance from the center to the farthest point of the
 *  group's contents; the angle knob sits past it so it never covers a shape.
 *  A `locked` group's guide draws its lines and no handles, and takes no press. */
export interface SymmetryGuideSource {
  current(): { group: string; spec: SymmetrySpec; center: Point; reach?: number; locked?: boolean } | null;
  subscribe(listener: () => void): () => void;
}

const CURSORS: Record<SymmetryHandle, string> = { center: 'move', angle: 'grab', step: 'grab', row: 'grab' };

/**
 * Each handle the guide shows for `spec`, in screen pixels, topmost first.
 * The angle knob sits `knobPx` out, or further when the contents' `reach`
 * (world) puts it on a shape: then it is far enough out that a circle of twice
 * `clearPx` about it clears the contents' reach as drawn on screen, so its hit
 * circle of that radius clears them with as much again, at any zoom on either axis.
 */
export function guideHandles(
  spec: SymmetrySpec,
  center: Point,
  view: View,
  knobPx: number,
  reach = 0,
  clearPx = 0,
): Array<{ handle: SymmetryHandle; at: Point }> {
  const t = viewToTransform(view);
  const [cx, cy] = worldToScreen(center.x, center.y, t);
  // The center first: where a step or row handle sits on it, as at a zero spacing, a press still moves the group.
  const out: Array<{ handle: SymmetryHandle; at: Point }> = [{ handle: 'center', at: { x: cx, y: cy } }];
  const along = (handle: SymmetryHandle, angle: number, dist: number): void => {
    const [x, y] = worldToScreen(center.x + Math.cos(angle) * dist, center.y + Math.sin(angle) * dist, t);
    // A step its spacing or angle puts nowhere has no handle, as it draws no copy.
    if (Number.isFinite(x) && Number.isFinite(y)) out.push({ handle, at: { x, y } });
  };
  // The row above the step: where they meet, as on a collapsed lattice, the row is what drags them apart.
  if (spec.kind === 'wallpaper') along('row', spec.angle + spec.rowAngle, spec.rowSpacing);
  if (spec.kind === 'repeat' || spec.kind === 'wallpaper') along('step', spec.angle, spec.spacing);
  if (hasAxis(spec)) {
    const d = screenDir(spec.angle, view);
    const clear = reach > 0 ? clearance(d, reach * Math.abs(view.scale.x), reach * Math.abs(view.scale.y), 2 * clearPx) : 0;
    const dist = Math.max(knobPx, clear);
    const at = { x: cx + d.x * dist, y: cy + d.y * dist };
    if (Number.isFinite(at.x) && Number.isFinite(at.y)) out.push({ handle: 'angle', at });
  }
  return out;
}

/**
 * How far along unit screen direction `d` a point must be to lie at least `gap` from every point of the ellipse
 * with semi-axes `a` and `b` along the screen's axes: the least `(gap + h(u)) / (u · d)` over directions `u`, `h`
 * being the ellipse's support function. Sampled, then refined about the best sample.
 */
function clearance(d: Point, a: number, b: number, gap: number): number {
  if (a === b) return a + gap;
  const base = Math.atan2(d.y, d.x);
  const along = (phi: number): number => {
    const ux = Math.cos(base + phi);
    const uy = Math.sin(base + phi);
    return (gap + Math.hypot(a * ux, b * uy)) / Math.cos(phi);
  };
  const n = 64;
  const step = Math.PI / n;
  let best = 0;
  for (let k = 1 - n / 2; k < n / 2; k++) if (along(k * step) < along(best)) best = k * step;
  let lo = best - step;
  let hi = best + step;
  for (let k = 0; k < 40; k++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    if (along(m1) < along(m2)) hi = m2;
    else lo = m1;
  }
  return Math.min(along(best), along((lo + hi) / 2));
}

/** Whether the kind has an axis whose angle changes its copies. */
export function hasAxis(spec: SymmetrySpec): boolean {
  return spec.kind === 'mirror' || spec.kind === 'both' || spec.kind === 'kaleidoscope';
}

/** A world direction at `angle`, as a unit vector on screen. */
function screenDir(angle: number, view: View): Point {
  const x = Math.cos(angle) * view.scale.x;
  const y = Math.sin(angle) * view.scale.y;
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len };
}

/** The part of the line from (`x`, `y`) along `d`, from `t0` on, that lies on a canvas of `dims`, or `null` for none. */
function clipToBox(x: number, y: number, d: Point, t0: number, dims: { width: number; height: number }): [Point, Point] | null {
  let lo = t0;
  let hi = Infinity;
  for (const [p, dp, max] of [[x, d.x, dims.width], [y, d.y, dims.height]] as const) {
    if (dp === 0) {
      if (p < 0 || p > max) return null;
      continue;
    }
    const a = (0 - p) / dp;
    const b = (max - p) / dp;
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
  }
  if (!(lo < hi)) return null;
  return [{ x: x + d.x * lo, y: y + d.y * lo }, { x: x + d.x * hi, y: y + d.y * hi }];
}

/** The angles of the lines a spec reflects across: for a wallpaper, those
 *  through the center its cell reflects across. */
function mirrorAngles(spec: SymmetrySpec): number[] {
  if (spec.kind === 'wallpaper') {
    return spec.cell === 'none' ? [] : mirrorAngles({ ...spec, kind: spec.cell, angle: spec.angle + spec.cellAngle });
  }
  if (spec.kind === 'mirror') return [spec.angle];
  if (spec.kind === 'both') return [spec.angle, spec.angle + Math.PI / 2];
  if (spec.kind === 'kaleidoscope') {
    const n = wedges(spec);
    return Array.from({ length: n }, (_, k) => spec.angle + (Math.PI * k) / n);
  }
  return [];
}

/**
 * The active group's guide: its mirror lines across the canvas, a spoke per
 * wedge of a radial kind, a repeat's line and steps, and the handles that
 * move the center, turn the axis and stretch a repeat. Only a handle is hit;
 * a stroke can start anywhere else, on a line included.
 */
export function createSymmetryGuideLayer(source: SymmetryGuideSource, style: SymmetryGuideStyle = {}): RenderLayer<unknown> {
  const color = style.color ?? 'rgba(0, 140, 255, 0.9)';
  const faint = style.faintColor ?? 'rgba(0, 140, 255, 0.35)';
  const r = style.handleRadiusPx ?? 5;
  const hitR = style.hitRadiusPx ?? 9;
  const knob = style.knobDistancePx ?? 64;
  const stroke = (c: string) => ({ paint: { kind: 'solid' as const, color: c }, width: { px: 1 } });
  const line = (a: Point, b: Point, c: string): DrawCommand => ({ kind: 'path', path: linePath(a, b), stroke: stroke(c) });
  const dot = (at: Point, radius: number): Path => ellipsePath({ x: at.x - radius, y: at.y - radius, width: radius * 2, height: radius * 2 });

  return {
    id: SYMMETRY_GUIDE_ID,
    label: 'Symmetry guide',
    space: 'screen',
    subscribe: source.subscribe,
    draw(_data, view, dims): DrawCommand[] {
      const g = source.current();
      if (!g) return [];
      const { spec, center, reach: contentReach = 0 } = g;
      const t = viewToTransform(view);
      const [cx, cy] = worldToScreen(center.x, center.y, t);
      const out: DrawCommand[] = [];
      // A line through the center at `a`, or only its half from the center out, cut to the canvas.
      const across = (a: number, c: string, half = false): void => {
        const d = screenDir(a, view);
        const seg = clipToBox(cx, cy, d, half ? 0 : -Infinity, dims);
        if (seg) out.push(line(seg[0], seg[1], c));
      };
      for (const a of mirrorAngles(spec)) across(a, color);
      if (spec.kind === 'radial') {
        const n = wedges(spec);
        for (let k = 0; k < n; k++) across(spec.angle + (2 * Math.PI * k) / n, faint, true);
      }
      if (spec.kind === 'repeat') {
        across(spec.spacing < 0 ? spec.angle + Math.PI : spec.angle, faint, true);
        for (const m of SYMMETRY_KINDS.repeat.transforms(spec, center)) {
          const [wx, wy] = transformPoint(m, center.x, center.y);
          const [x, y] = worldToScreen(wx, wy, t);
          out.push({ kind: 'path', path: dot({ x, y }, 2.5), fill: { paint: { kind: 'solid', color: faint } } });
        }
      }
      if (spec.kind === 'wallpaper') out.push(...latticeGuide(spec, center, view, faint));
      const handles = g.locked ? [] : guideHandles(spec, center, view, knob, contentReach, hitR);
      for (const h of handles) {
        if (h.handle === 'angle') out.push(line({ x: cx, y: cy }, h.at, color));
        if (h.handle === 'step' || h.handle === 'row') out.push(line({ x: cx, y: cy }, h.at, faint));
      }
      // Bottommost first, so where two handles sit on one point the one a press takes is drawn on top.
      for (const h of [...handles].reverse()) {
        out.push({
          kind: 'path',
          path: dot(h.at, h.handle === 'center' ? r + 1 : r),
          fill: { paint: { kind: 'solid', color: h.handle === 'center' ? color : '#fff' } },
          stroke: { paint: { kind: 'solid', color: h.handle === 'center' ? '#fff' : color }, width: { px: 1.5 } },
        });
      }
      return out;
    },
    hitTest(worldX, worldY, _data, view): LayerHit | null {
      const g = source.current();
      if (!g || g.locked) return null;
      const [px, py] = worldToScreen(worldX, worldY, viewToTransform(view));
      // The nearest handle in reach, and on a tie the one drawn on top.
      let best: SymmetryHandle | null = null;
      let bestD = hitR;
      for (const h of guideHandles(g.spec, g.center, view, knob, g.reach ?? 0, hitR)) {
        const d = Math.hypot(px - h.at.x, py - h.at.y);
        if (d < bestD || (best === null && d <= bestD)) {
          best = h.handle;
          bestD = d;
        }
      }
      if (best === null) return null;
      const press: SymmetryHandlePress = { handle: best, group: g.group };
      return { strength: 'exclusive', cursor: CURSORS[best], initialScratch: press };
    },
  };
}

/** A wallpaper's extent outlined, and a dot at each lattice point it draws a cell at. */
function latticeGuide(spec: SymmetrySpec, center: Point, view: View, color: string): DrawCommand[] {
  const t = viewToTransform(view);
  const { x, y, width, height } = spec.extent;
  const [x0, y0] = worldToScreen(center.x + x, center.y + y, t);
  const [x1, y1] = worldToScreen(center.x + x + width, center.y + y + height, t);
  const paint = { kind: 'solid' as const, color };
  const out: DrawCommand[] = [x0, y0, x1, y1].every(Number.isFinite) ? [{
    kind: 'path',
    path: rectPath(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)),
    stroke: { paint, width: { px: 1 }, dash: [4, 4] },
  }] : [];
  for (const p of wallpaperLattice(spec, center)) {
    const [px, py] = worldToScreen(center.x + p.x, center.y + p.y, t);
    out.push({ kind: 'path', path: ellipsePath({ x: px - 2, y: py - 2, width: 4, height: 4 }), fill: { paint } });
  }
  return out;
}
