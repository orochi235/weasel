import { CHROME_COLORS, chromeColorFrom, type ChromeColorRole } from '@weasel-js/core';
import {
  transformPoint, ellipsePath, linePath, polygonFromPoints, type Path, type Point, type PoseLinear, type View,
} from '@weasel-js/geom';
import {
  deriveParallaxView, viewToTransform, worldToScreen, type ParallaxOptions, type LayerHit, type RenderLayer,
} from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import { inverseLinearFrame } from './group';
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
 *  A `locked` group's guide draws its lines and no handles, and takes no press.
 *  `frame` is the linear part of the frame the group draws in, which its spec's
 *  angles and distances are measured in; absent for none. */
export interface SymmetryGuideSource {
  current(): { group: string; spec: SymmetrySpec; center: Point; reach?: number; locked?: boolean; frame?: PoseLinear; parallax?: ParallaxOptions } | null;
  subscribe(listener: () => void): () => void;
}

const CURSORS: Record<SymmetryHandle, string> = { center: 'move', angle: 'grab', step: 'grab', row: 'grab' };

/**
 * Each handle the guide shows for `spec`, in screen pixels, topmost first.
 * The angle knob sits `knobPx` out, or further when the contents' `reach`
 * (world) puts it on a shape: then it is far enough out that a circle of twice
 * `clearPx` about it clears the contents' reach as drawn on screen, so its hit
 * circle of that radius clears them with as much again, at any zoom on either axis.
 * `frame`, the linear part of the frame the group draws in, turns, mirrors and
 * scales every angle and distance of `spec` as it does the copies.
 */
export function guideHandles(
  spec: SymmetrySpec,
  center: Point,
  view: View,
  knobPx: number,
  reach = 0,
  clearPx = 0,
  frame?: PoseLinear,
): Array<{ handle: SymmetryHandle; at: Point }> {
  const p = projection(center, view, frame);
  // The center first: where a step or row handle sits on it, as at a zero spacing, a press still moves the group.
  const out: Array<{ handle: SymmetryHandle; at: Point }> = [{ handle: 'center', at: p.center }];
  const along = (handle: SymmetryHandle, angle: number, dist: number): void => {
    const at = p.at(Math.cos(angle) * dist, Math.sin(angle) * dist);
    // A step its spacing or angle puts nowhere has no handle, as it draws no copy.
    if (Number.isFinite(at.x) && Number.isFinite(at.y)) out.push({ handle, at });
  };
  // The row above the step: where they meet, as on a collapsed lattice, the row is what drags them apart.
  if (spec.kind === 'wallpaper') along('row', spec.angle + spec.rowAngle, spec.rowSpacing);
  if (spec.kind === 'repeat' || spec.kind === 'wallpaper') along('step', spec.angle, spec.spacing);
  if (hasAxis(spec)) {
    const d = p.dir(spec.angle);
    const clear = reach > 0 ? clearance(d, reach * Math.abs(view.scale.x), reach * Math.abs(view.scale.y), 2 * clearPx) : 0;
    const dist = Math.max(knobPx, clear);
    const at = { x: p.center.x + d.x * dist, y: p.center.y + d.y * dist };
    if (Number.isFinite(at.x) && Number.isFinite(at.y)) out.push({ handle: 'angle', at });
  }
  return out;
}

/** Where the guide of a group centered at `center` draws on screen: its center, the point an offset from the center
 *  in the group's frame lands on, and the screen direction of an angle measured in that frame. */
interface Projection {
  center: Point;
  at(dx: number, dy: number): Point;
  dir(angle: number): Point;
}

function projection(center: Point, view: View, frame: PoseLinear | undefined): Projection {
  const t = viewToTransform(view);
  const [a, b, c, d] = (inverseLinearFrame(frame) && frame) || [1, 0, 0, 1];
  const screen = (x: number, y: number): Point => {
    const [sx, sy] = worldToScreen(x, y, t);
    return { x: sx, y: sy };
  };
  return {
    center: screen(center.x, center.y),
    at: (dx, dy) => screen(center.x + a * dx + c * dy, center.y + b * dx + d * dy),
    dir(angle) {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const x = (a * cos + c * sin) * view.scale.x;
      const y = (b * cos + d * sin) * view.scale.y;
      const len = Math.hypot(x, y) || 1;
      return { x: x / len, y: y / len };
    },
  };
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

/** The theme roles a symmetry guide is drawn in: its mirror lines and handles, and the lighter lines under them. */
export const SYMMETRY_COLORS = {
  guide: { token: '--wzl-canvas-symmetry', fallback: 'rgba(0, 140, 255, 0.9)' },
  faint: { token: '--wzl-canvas-symmetry-faint', fallback: 'rgba(0, 140, 255, 0.35)' },
} as const satisfies Readonly<Record<string, ChromeColorRole>>;

/**
 * The active group's guide: its mirror lines across the canvas, a spoke per
 * wedge of a radial kind, a repeat's line and steps, a wallpaper's dashed
 * extent and lattice dots, and the handles that move the center, turn the
 * axis, stretch a repeat, and set a wallpaper's step and row. Only a handle is hit;
 * a stroke can start anywhere else, on a line included.
 */
export function createSymmetryGuideLayer(source: SymmetryGuideSource, style: SymmetryGuideStyle = {}): RenderLayer<unknown> {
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
    draw(data, view, dims): DrawCommand[] {
      const g = source.current();
      if (!g) return [];
      const color = style.color ?? chromeColorFrom(data, SYMMETRY_COLORS.guide);
      const faint = style.faintColor ?? chromeColorFrom(data, SYMMETRY_COLORS.faint);
      const face = chromeColorFrom(data, CHROME_COLORS.anchorFill);
      const { spec, center, reach: contentReach = 0, frame } = g;
      const planeView = g.parallax ? deriveParallaxView(view, g.parallax) : view;
      const p = projection(center, planeView, frame);
      const { x: cx, y: cy } = p.center;
      const out: DrawCommand[] = [];
      // A line through the center at `a`, or only its half from the center out, cut to the canvas.
      const across = (a: number, c: string, half = false): void => {
        const seg = clipToBox(cx, cy, p.dir(a), half ? 0 : -Infinity, dims);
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
          out.push({ kind: 'path', path: dot(p.at(wx - center.x, wy - center.y), 2.5), fill: { paint: { kind: 'solid', color: faint } } });
        }
      }
      if (spec.kind === 'wallpaper') out.push(...latticeGuide(spec, center, p, faint));
      const handles = g.locked ? [] : guideHandles(spec, center, planeView, knob, contentReach, hitR, frame);
      for (const h of handles) {
        if (h.handle === 'angle') out.push(line({ x: cx, y: cy }, h.at, color));
        if (h.handle === 'step' || h.handle === 'row') out.push(line({ x: cx, y: cy }, h.at, faint));
      }
      // Bottommost first, so where two handles sit on one point the one a press takes is drawn on top.
      for (const h of [...handles].reverse()) {
        out.push({
          kind: 'path',
          path: dot(h.at, h.handle === 'center' ? r + 1 : r),
          fill: { paint: { kind: 'solid', color: h.handle === 'center' ? color : face } },
          stroke: { paint: { kind: 'solid', color: h.handle === 'center' ? face : color }, width: { px: 1.5 } },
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
      const planeView = g.parallax ? deriveParallaxView(view, g.parallax) : view;
      for (const h of guideHandles(g.spec, g.center, planeView, knob, g.reach ?? 0, hitR, g.frame)) {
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

/** A wallpaper's extent outlined, and a dot at each lattice point it draws a cell at, all in the group's frame. */
function latticeGuide(spec: SymmetrySpec, center: Point, p: Projection, color: string): DrawCommand[] {
  const { x, y, width, height } = spec.extent;
  const paint = { kind: 'solid' as const, color };
  const corners = [p.at(x, y), p.at(x + width, y), p.at(x + width, y + height), p.at(x, y + height)];
  const out: DrawCommand[] = corners.every((c) => Number.isFinite(c.x) && Number.isFinite(c.y)) ? [{
    kind: 'path',
    path: polygonFromPoints(corners),
    stroke: { paint, width: { px: 1 }, dash: [4, 4] },
  }] : [];
  for (const q of wallpaperLattice(spec, center)) {
    const at = p.at(q.x, q.y);
    out.push({ kind: 'path', path: ellipsePath({ x: at.x - 2, y: at.y - 2, width: 4, height: 4 }), fill: { paint } });
  }
  return out;
}
