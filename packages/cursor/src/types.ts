import { tokenizePathData } from '@weasel-js/geom';

/**
 * A cursor glyph: SVG path `d` strings tagged with a paint role, plus the
 * hotspot in glyph units. The same record feeds both the data-URI baker and
 * the Path2D painter, so `d` is the one geometry form neither has to translate.
 */
export interface CursorGlyph {
  /** Side of the square viewBox the paths are authored in. */
  readonly box: number;
  /** Hotspot in glyph units, scaled to integer CSS px at bake time. */
  readonly hotspot: readonly [number, number];
  /**
   * The glyph-unit radius a `worldRadius` spec means, for glyphs that measure
   * something, such as a brush ring. Defaults to the box's inscribed radius.
   * A glyph that sets it keeps chrome line weight at any size, on every tier.
   */
  readonly radius?: number;
  /** Where a mark goes, for a glyph that can carry one. */
  readonly mark?: CursorMarkSlot;
  readonly paths: readonly CursorPath[];
  /**
   * Paths drawn after `paths`, halo and all, so their halo separates them from
   * what is under them: the mark `markedGlyph` sets in the slot.
   */
  readonly over?: readonly CursorPath[];
}

/** Where a glyph leaves room for a mark, in its own units. */
export interface CursorMarkSlot {
  /** The center the mark's box lands on, with the glyph already moved by `shift`. */
  readonly x: number;
  readonly y: number;
  /** The side the mark's box is scaled to. */
  readonly size: number;
  /** How far the glyph moves, hotspot included, to make room when it carries a mark. */
  readonly shift?: readonly [number, number];
}

/** A mark: paths centered in a square box of their own, which a slot scales and places. */
export interface CursorMark {
  readonly box: number;
  readonly paths: readonly CursorPath[];
}

/** One path of a {@link CursorGlyph}, tagged with the role that decides its paint. */
export type CursorPath =
  /** A filled part of the silhouette. */
  | { readonly role: 'ink'; readonly d: string }
  /** An unfilled part of the silhouette — a handle, a wire, an arc. */
  | { readonly role: 'stroke'; readonly d: string; readonly width: number }
  /** A division inside the silhouette, drawn in the halo color. */
  | { readonly role: 'detail'; readonly d: string; readonly width: number }
  /** A literal color, for glyphs that carry a swatch. */
  | { readonly role: 'accent'; readonly d: string; readonly fill: string };

/**
 * Ink and halo are constants of the register rather than parameters: a
 * self-contrasting glyph reads on white paper, dark chrome and mid-tone
 * artwork alike precisely because it does not track the theme.
 */
export const CURSOR_INK = '#141418';
/** The outline stroked around every silhouette member. */
export const CURSOR_HALO = '#ffffff';
/** Halo stroke width in glyph units; a stroke path's halo adds it to the path's own width. */
export const CURSOR_HALO_WIDTH = 2.6;

/**
 * Rotation steps a baked angle is quantized to. Below 16 the cursor visibly
 * snaps against a smoothly rotating selection; above it the cache grows for no
 * perceptible gain.
 */
export const CURSOR_ANGLE_STEPS = 16;

/**
 * Chrome silently drops a cursor image above this size and falls back to the
 * keyword after the comma, with no error anywhere.
 */
export const CURSOR_MAX_CSS_PX = 128;

/**
 * Visits the discs that bound an authored `d` string, for the fit guards below:
 * a vertex as a disc of radius 0, an arc as the whole circle it lies on.
 *
 * An arc is bounded by the whole circle it lies on. Expanding the arc's
 * *endpoint* by the radii instead over-reports whenever an endpoint sits at an
 * extreme of the circle, which is where the half-circle idiom these glyphs use
 * puts it.
 *
 * The authored dialect is absolute `M`/`L`/`A`/`Z` with circular arcs, as
 * `placeCursorPath` reads it. Anything else would be measured wrong, a relative
 * command as if absolute and an `H` as no point at all, so it throws.
 */
function walk(d: string, see: (x: number, y: number, r: number) => void): void {
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  for (const { cmd, args: nums } of tokenizePathData(d)) {
    if (cmd !== cmd.toUpperCase()) {
      throw new Error(`cursor glyph path uses a relative command '${cmd}': ${d}`);
    }
    const arity = cmd === 'M' || cmd === 'L' ? 2 : cmd === 'A' ? 7 : cmd === 'Z' ? 0 : -1;
    if (arity < 0) throw new Error(`cursor glyph path uses '${cmd}', outside the M, L, A and Z the fit guards read: ${d}`);
    if (arity > 0 && (nums.length === 0 || nums.length % arity !== 0)) {
      throw new Error(`cursor glyph path '${cmd}' has ${nums.length} numbers, which are not whole points: ${d}`);
    }
    if (cmd === 'Z') {
      cx = sx;
      cy = sy;
      continue;
    }
    if (cmd === 'A') {
      for (let i = 0; i + 7 <= nums.length; i += 7) {
        const [rx, ry, , largeArc, sweep, x, y] = nums.slice(i, i + 7) as [number, number, number, number, number, number, number];
        // SVG draws an arc with a zero radius as a line to its end, and leaves out one that ends where it starts.
        if (rx === 0 || ry === 0 || (x === cx && y === cy)) {
          cx = x;
          cy = y;
          see(cx, cy, 0);
          continue;
        }
        if (Math.abs(rx) !== Math.abs(ry)) throw new Error(`cursor glyph path has an elliptical arc (${rx} by ${ry}): ${d}`);
        const dx = x - cx;
        const dy = y - cy;
        const half = Math.hypot(dx, dy) / 2;
        // SVG scales a radius too short for its chord up to half the chord.
        const r = Math.max(Math.abs(rx), half);
        // Centre sits off the chord midpoint by this much, perpendicular to it.
        const off = Math.sqrt(Math.max(0, r * r - half * half));
        const sign = largeArc === sweep ? -1 : 1;
        const ux = half > 0 ? -dy / (half * 2) : 0;
        const uy = half > 0 ? dx / (half * 2) : 0;
        const ox = (cx + x) / 2 + sign * off * ux;
        const oy = (cy + y) / 2 + sign * off * uy;
        see(ox, oy, r);
        cx = x;
        cy = y;
      }
      continue;
    }
    // M and L: plain coordinate pairs.
    for (let i = 0; i + 2 <= nums.length; i += 2) {
      cx = nums[i]!;
      cy = nums[i + 1]!;
      if (cmd === 'M' && i === 0) {
        sx = cx;
        sy = cy;
      }
      see(cx, cy, 0);
    }
  }
}

/** Slack for authored decimals: a ring drawn flush with the edge, as `brush` is, fits rather than failing on rounding, which a half-circle's center picks up at 1e-7. */
const FIT_EPSILON = 1e-6;

/** How far a path's paint reaches past its geometry: its halo, or a halo-less detail's own half width. */
function reach(p: CursorPath): number {
  switch (p.role) {
    case 'ink':
    case 'accent':
      return CURSOR_HALO_WIDTH / 2;
    case 'stroke':
      return (p.width + CURSOR_HALO_WIDTH) / 2;
    case 'detail':
      return p.width / 2;
  }
}

/**
 * True when every authored path's paint, halo included, sits inside the
 * viewBox. A clipped halo is invisible at proof size and flattens the glyph's
 * outline at cursor size.
 */
export function haloFitsInBox(glyph: CursorGlyph): boolean {
  let ok = true;
  for (const p of [...glyph.paths, ...(glyph.over ?? [])]) {
    const margin = reach(p);
    walk(p.d, (x, y, r) => {
      for (const v of [x, y]) {
        if (v - r < margin - FIT_EPSILON || v + r > glyph.box - margin + FIT_EPSILON) ok = false;
      }
    });
  }
  return ok;
}

/**
 * True when the glyph still fits its viewBox at every rotation — i.e. every
 * authored path's paint, halo included, is inside the box's inscribed circle.
 *
 * Bake rotates about the box center in a viewBox that does not grow, so a
 * glyph that merely satisfies {@link haloFitsInBox} can have its corners
 * sheared off partway round.
 */
export function rotationFitsInBox(glyph: CursorGlyph): boolean {
  const c = glyph.box / 2;
  let ok = true;
  for (const p of [...glyph.paths, ...(glyph.over ?? [])]) {
    const limit = c - reach(p);
    walk(p.d, (x, y, r) => {
      if (Math.hypot(x - c, y - c) + r > limit + FIT_EPSILON) ok = false;
    });
  }
  return ok;
}
