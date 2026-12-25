import { readCursorPath } from './path';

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
  readonly over?: readonly (readonly CursorPath[])[];
}

/** Every path of a glyph, its `over` layers included. */
export function glyphPaths(glyph: CursorGlyph): readonly CursorPath[] {
  return [...glyph.paths, ...(glyph.over ?? []).flat()];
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

type See = (x: number, y: number) => void;
/** The angles, about an arc's center, where a visitor's measure can peak. */
type Extrema = (x: number, y: number) => readonly number[];

/** Visits the extrema of the circular arc from `(cx, cy)`, then its end. `arc` is one group of an `A`'s arguments, its
 *  end not `(cx, cy)`: SVG omits an arc whose ends meet. */
function walkArc(cx: number, cy: number, arc: readonly number[], see: See, extrema: Extrema): void {
  const [rx, ry, , largeArc, sweep, x, y] = arc as [number, number, number, number, number, number, number];
  // A zero radius draws a line to the arc's end.
  if (rx === 0 || ry === 0) {
    see(x, y);
    return;
  }
  const dx = x - cx;
  const dy = y - cy;
  const half = Math.hypot(dx, dy) / 2;
  // SVG scales a radius too short for its chord up to half the chord.
  const r = Math.max(Math.abs(rx), half);
  // Centre sits off the chord midpoint by this much, perpendicular to it.
  const off = Math.sqrt(Math.max(0, r * r - half * half));
  const sign = largeArc === sweep ? -1 : 1;
  // Ends a few subnormals apart can have a chord that rounds to 0.
  const ux = half > 0 ? -dy / (half * 2) : 0;
  const uy = half > 0 ? dx / (half * 2) : 0;
  const ox = (cx + x) / 2 + sign * off * ux;
  const oy = (cy + y) / 2 + sign * off * uy;
  const start = Math.atan2(cy - oy, cx - ox);
  const end = Math.atan2(y - oy, x - ox);
  const direction = sweep ? 1 : -1;
  const turn = 2 * Math.PI;
  const distance = (angle: number): number => ((direction * (angle - start) % turn) + turn) % turn;
  for (const angle of extrema(ox, oy)) {
    if (distance(angle) <= distance(end)) see(ox + r * Math.cos(angle), oy + r * Math.sin(angle));
  }
  see(x, y);
}

/** Visits what a path paints: the endpoints and requested extrema of every segment that draws. A point is visited
 *  only once a segment leaves it, so a move alone, or a move followed only by arcs SVG omits, paints nothing. */
function walk(d: string, see: See, extrema: Extrema): void {
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  // Whether the current point is still unvisited, nothing yet drawn from it.
  let pending = false;
  const leave = (): void => {
    if (pending) see(cx, cy);
    pending = false;
  };
  for (const { cmd, args } of readCursorPath(d)) {
    if (cmd === 'Z') {
      // A close draws from here even with no length: its round cap paints.
      leave();
      cx = sx;
      cy = sy;
    } else if (cmd === 'A') {
      for (let i = 0; i + 7 <= args.length; i += 7) {
        const arc = args.slice(i, i + 7);
        const [x, y] = arc.slice(5) as [number, number];
        if (x === cx && y === cy) continue;
        leave();
        walkArc(cx, cy, arc, see, extrema);
        cx = x;
        cy = y;
      }
    } else {
      // A move's first pair moves; every pair after it, and every `L` pair, is a line.
      let i = 0;
      if (cmd === 'M') {
        [sx, sy] = args as [number, number];
        cx = sx;
        cy = sy;
        pending = true;
        i = 2;
      }
      for (; i + 2 <= args.length; i += 2) {
        leave();
        [cx, cy] = args.slice(i, i + 2) as [number, number];
        see(cx, cy);
      }
    }
  }
}

/** Slack for authored decimals: a ring drawn flush with the edge, as `brush` is, fits rather than failing on rounding, which a half-circle's center picks up at 1e-7. */
export const FIT_EPSILON = 1e-6;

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

/** Maximum paint overflow beyond the box, in glyph units. */
export function cursorOverflow(glyph: CursorGlyph, lineScale: number, angle = 0): number {
  const c = glyph.box / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  let overflow = 0;
  for (const p of glyphPaths(glyph)) {
    const margin = reach(p) * lineScale;
    walk(p.d, (x, y) => {
      const dx = x - c;
      const dy = y - c;
      overflow = Math.max(overflow, Math.abs(cos * dx - sin * dy) + margin - c,
        Math.abs(sin * dx + cos * dy) + margin - c);
    }, () => [0, Math.PI / 2, Math.PI, -Math.PI / 2].map((axis) => axis - angle));
  }
  return overflow;
}

/** True when every authored path's paint, halo included, sits inside the viewBox. */
export function haloFitsInBox(glyph: CursorGlyph): boolean {
  return cursorOverflow(glyph, 1) <= FIT_EPSILON;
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
  for (const p of glyphPaths(glyph)) {
    const limit = c - reach(p);
    walk(p.d, (x, y) => {
      if (Math.hypot(x - c, y - c) > limit + FIT_EPSILON) ok = false;
    }, (x, y) => [Math.atan2(y - c, x - c)]);
  }
  return ok;
}
