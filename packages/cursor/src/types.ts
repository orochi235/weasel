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
