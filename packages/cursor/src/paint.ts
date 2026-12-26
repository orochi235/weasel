import { createPart } from '@weasel-js/registry';
import { drawnCursorPath } from './path';
import { CURSOR_HALO, CURSOR_HALO_WIDTH, CURSOR_INK } from './types';
import type { CursorGlyph, CursorPath } from './types';

/**
 * One path of a glyph, with the paint the register gives it. Not a renderer's
 * own type: the baker and the painted-tier layer both draw from the same
 * list, so the two tiers show the same glyph.
 *
 * Stroked ops are round-capped and round-joined.
 */
export interface CursorPaintOp {
  /** The path as drawn: the authored `d`, the same string, unless it holds an arc whose ends meet, which is left out. */
  readonly d: string;
  readonly fill?: string;
  readonly stroke?: { readonly color: string; readonly width: number };
}

/** Options for {@link cursorPaintOps}. */
export interface PaintOptions {
  /**
   * Multiplies every stroke width, leaving geometry alone. Default 1.
   *
   * A world-sized glyph passes the reciprocal of its scale here so line weight
   * stays chrome-weight in CSS px.
   */
  readonly lineWidthScale?: number;
}

type Paint = Omit<CursorPaintOp, 'd'>;

/**
 * The halo pass. One pass under everything rather than a per-path
 * `paint-order`: with each path haloing itself, a later path's halo cuts a
 * white trench through an earlier path's fill wherever the two overlap.
 */
function halo(p: CursorPath, k: number): Paint | null {
  switch (p.role) {
    case 'ink':
    case 'accent':
      return { fill: CURSOR_HALO, stroke: { color: CURSOR_HALO, width: CURSOR_HALO_WIDTH * k } };
    case 'stroke':
      return { stroke: { color: CURSOR_HALO, width: (p.width + CURSOR_HALO_WIDTH) * k } };
    // A detail IS halo-coloured and sits on top of the ink; it has no halo.
    case 'detail':
      return null;
  }
}

function ink(p: CursorPath, k: number): Paint {
  switch (p.role) {
    case 'ink':
      return { fill: CURSOR_INK };
    case 'stroke':
      return { stroke: { color: CURSOR_INK, width: p.width * k } };
    case 'detail':
      return { stroke: { color: CURSOR_HALO, width: p.width * k } };
    case 'accent':
      return { fill: p.fill };
  }
}

/** Each path's drawn data, read once: the painted layer asks for the ops on every draw. */
const drawn = createPart((p: CursorPath) => drawnCursorPath(p.d));

/** `paint` on `p`'s drawn path, less a stroke too thin to draw, which a Canvas 2D host would draw at its last width;
 *  null when nothing is left to paint. */
function op(p: CursorPath, paint: Paint | null): CursorPaintOp | null {
  const d = paint && drawn(p);
  if (d === null || !paint) return null;
  const stroke = paint.stroke && paint.stroke.width > 0 ? paint.stroke : undefined;
  if (paint.fill === undefined && !stroke) return null;
  return { d, ...(paint.fill === undefined ? {} : { fill: paint.fill }), ...(stroke ? { stroke } : {}) };
}

/** One layer's paints: all its halos, then all its ink. */
function layer(paths: readonly CursorPath[], k: number, out: CursorPaintOp[]): void {
  for (const pass of [halo, ink]) {
    for (const p of paths) {
      const o = op(p, pass(p, k));
      if (o) out.push(o);
    }
  }
}

/** Every paint a glyph needs, in draw order: its paths' halos and ink, then its `over` layers in order. An op that
 *  would paint nothing, such as a stroke of width 0 or a path that only moves, is left out, and an arc whose ends
 *  meet is left out of its path. Throws for a path outside the authored dialect, as `bakeCursor` does. */
export function cursorPaintOps(glyph: CursorGlyph, opts: PaintOptions = {}): CursorPaintOp[] {
  const k = opts.lineWidthScale ?? 1;
  const out: CursorPaintOp[] = [];
  layer(glyph.paths, k, out);
  for (const overlay of glyph.over ?? []) layer(overlay, k, out);
  return out;
}

/** An affine `[a, b, c, d, e, f]`: `x' = ax + cy + e`, `y' = bx + dy + f`. */
export type CursorMatrix = readonly [number, number, number, number, number, number];

/** Where and how large {@link cursorPaintMatrix} places a glyph. */
export interface PaintPlacement {
  /** Rendered size in CSS px, as `bakeCursor` means it. */
  readonly size: number;
  /** Clockwise rotation in radians. Default 0. */
  readonly angle?: number;
  /** Where the hotspot goes — the pointer, in the layer's own coords. */
  readonly at: { readonly x: number; readonly y: number };
}

/**
 * Where a glyph's own units land, to place it under the pointer at a size and
 * an angle. Rotation is about the hotspot, not the box center, which is the
 * same placement the baker produces.
 *
 * Unquantized on purpose: the 22.5° step exists to bound the bake cache, and
 * the painter has no cache to bound.
 */
export function cursorPaintMatrix(glyph: CursorGlyph, placement: PaintPlacement): CursorMatrix {
  const s = placement.size / glyph.box;
  const theta = placement.angle ?? 0;
  // y is down, so a positive angle carries +x toward +y — clockwise on screen.
  const a = s * Math.cos(theta);
  const b = s * Math.sin(theta);
  const [hx, hy] = glyph.hotspot;
  return [a, b, -b, a, placement.at.x - (a * hx - b * hy), placement.at.y - (b * hx + a * hy)];
}

/**
 * The CSS-px size a world-sized glyph is drawn at, so the circle its `radius`
 * names measures `worldRadius` world units on screen. A glyph with no `radius`
 * is measured by its inscribed circle. A positive size is at least one CSS px,
 * as a fixed-size brush is, so a brush too small for the zoom still shows.
 */
export function worldCursorPx(
  glyph: CursorGlyph,
  worldRadius: number,
  scale: number,
): number {
  const r = glyph.radius ?? glyph.box / 2;
  const px = worldRadius * scale * (glyph.box / r);
  return worldRadius > 0 && scale > 0 ? Math.max(1, px) : px;
}

/** The size in CSS px below which a glyph's line weight stops growing against it: its lines cover the whole box by
 *  then, and a width that went on growing would pass the largest number. */
const LEAST_WEIGHTED_PX = 2 ** -10;

/**
 * The `lineWidthScale` that keeps a glyph's line weight at chrome weight while
 * its geometry scales — what a world-sized glyph wants, and a glyph with a
 * `radius` at any size. Any other fixed-size glyph must not have it: there,
 * weight scaling is what makes the painted tier match the baked one. Finite at any size: under a thousandth of a
 * CSS px, where a line covers the glyph, it grows no further.
 */
export function chromeLineWidthScale(glyph: CursorGlyph, size: number): number {
  return glyph.box / Math.max(size, LEAST_WEIGHTED_PX);
}
