/**
 * Paint and Stroke types — the unified shape for "what color or texture
 * paints these pixels," modeled on SVG's paint-server concept.
 */

import type { Ease } from '@msb235/blits';
import type { MarkerRef } from './markerRef';
import type { PatternPaint } from './patternPaint';
import type { PatternTransform } from './patternTransform';
import type { ColorSpace } from './colorSpaces';
import type { HueInterpolation } from './hue';
import type { VertexWidth } from './vertexWidth';
import type { StrokeTrim } from './strokeTrim';

/**
 * Color/texture strategy for fills (and, via `Stroke.paint`, strokes).
 *
 * `kind` is optional and defaults to `'solid'` — `{ color: '#abc' }` is
 * equivalent to `{ kind: 'solid', color: '#abc' }`. Every other paint names
 * its kind.
 *
 * A pattern is one of the built-in tile kinds, an `image`, or a `texture`;
 * see `PatternPaint`.
 *
 * `interpolate` on a gradient names the space its stops blend through, and
 * defaults to `'rgb'`. `'oklab'` spaces the blend perceptually; `'oklch'`
 * additionally travels around the hue wheel, so red to blue stays saturated
 * instead of passing through a muddy purple. Alpha is linear in every space.
 * In a space that travels the wheel, `hue: 'longer'` goes the other way around.
 * A gradient's `stops`, `interpolate`, and `hue` are a `ColorRamp`'s, so any
 * gradient can be read as one.
 *
 * `transform` on a radial or conic gradient scales, skews, turns, or mirrors it about its `center`, after `radius`
 * and `angle` have placed it, so a circle becomes an ellipse. One with no inverse draws nothing. A linear gradient
 * needs none: its `from` and `to` hold any such map.
 */
export type Paint =
  | { kind?: 'solid'; color: string; opacity?: number }
  | PatternPaint
  | { kind: 'linear-gradient'; from: { x: number; y: number }; to: { x: number; y: number }; stops: GradStop[]; units?: PaintUnits; interpolate?: ColorSpace; hue?: HueInterpolation; opacity?: number }
  | { kind: 'radial-gradient'; center: { x: number; y: number }; radius: number; transform?: PatternTransform; stops: GradStop[]; units?: PaintUnits; interpolate?: ColorSpace; hue?: HueInterpolation; opacity?: number }
  | {
    kind: 'conic-gradient';
    center: { x: number; y: number };
    /** Where offset 0 starts, in radians from +x toward +y (clockwise on a y-down screen); the stops run the same way. */
    angle: number;
    transform?: PatternTransform;
    stops: GradStop[];
    units?: PaintUnits;
    interpolate?: ColorSpace;
    hue?: HueInterpolation;
    opacity?: number;
  };

/**
 * Which coordinate space a gradient's geometry (`from`/`to`, `center`,
 * `radius`) is expressed in. SVG's `gradientUnits`, plus an option for
 * paints that are themselves viewport furniture. Defaults to `'screen'`.
 *
 * - `'bounds'`: fractions of the painted node's bounding box, `0..1` on each
 *   axis — SVG `objectBoundingBox`. The paint follows the node through moves,
 *   resizes and rotation, and stretches with its box: on one that is not
 *   square, a radial gradient is an ellipse and a conic one's sweep is uneven.
 * - `'local'`: the coordinate space the geometry was handed to the renderer
 *   in — the enclosing group's frame.
 * - `'world'`: scene coordinates. The paint stays put under pan and zoom
 *   while the geometry moves through it. SVG `userSpaceOnUse`. Requires the
 *   renderer to have been handed a view matrix; falls back to `'screen'`
 *   when it has not.
 * - `'screen'`: CSS pixels of the drawing surface. For overlays and
 *   viewport-fixed washes that should not move with the content at all.
 */
export type PaintUnits = 'bounds' | 'local' | 'world' | 'screen';

/** A single color stop within a gradient. `offset` is in 0..1. */
export interface GradStop {
  offset: number;
  color: string;
  /** Shapes the way into this stop from the one before it. */
  ease?: Ease;
}

/** The gradient members of `Paint`, as one type. What a gradient editor
 *  edits, and what the gradient-specific helpers accept. */
export type GradientPaint = Extract<
  Paint,
  { kind: 'linear-gradient' | 'radial-gradient' | 'conic-gradient' }
>;

/** `GradientPaint['kind']` — the three gradient discriminants on their own. */
export type GradientKind = GradientPaint['kind'];

/**
 * Where a stroke sits relative to the geometric edge it strokes.
 *
 * - `'center'` (default): half the stroke width sits inside the geometry,
 *   half outside.
 * - `'inner'`: the entire stroke lies inside the geometry.
 * - `'outer'`: the entire stroke lies outside the geometry.
 *
 * Mirrors the (proposed) SVG `stroke-alignment` property.
 */
export type StrokeAlign = 'center' | 'inner' | 'outer';

/**
 * A length the author states either in world units (a plain number) or in
 * screen pixels (`{ px }`), resolved against the accumulated transform scale
 * wherever it is consumed — so a `{ px }` length holds its on-screen size as
 * the view zooms, with no call-site arithmetic.
 */
export type ScreenLength = number | { px: number };

/**
 * Resolve a {@link ScreenLength} to world units. A non-finite or zero scale
 * has no world to divide into, so the pixel count passes through unchanged
 * rather than becoming `Infinity`.
 */
export function resolveScreenLength(value: ScreenLength, scale: number): number {
  if (typeof value === 'number') return value;
  if (!Number.isFinite(scale) || scale === 0) return value.px;
  return value.px / scale;
}

/**
 * Fill style: the paint laid inside an outline. `Stroke`'s sibling, and the
 * same shape: a record holding a `paint`, with room for what belongs to the
 * fill rather than to the paint.
 *
 * A fill or stroke field holds one of three things (decided 2026-10-21):
 *
 * | State   | Spelling                                   |
 * |---------|--------------------------------------------|
 * | a paint | a record with a `paint`                    |
 * | none    | absent, `null`, or a record with no `paint` |
 * | inherit | `INHERIT` (`'inherit'`), where the field allows it: the source's field, whole |
 *
 * Absent is none everywhere: no reader turns it into a default color, so
 * whatever makes a node writes the paint it wants. A paint with alpha 0 or
 * the color `transparent` is a paint, invisible but still grabbable.
 * `resolveFill` and `resolveStroke` are the one reading of a field.
 *
 * A node's own fill or stroke inherits from its nearest enclosing container's,
 * walking on past a container that inherits too, and is none at the root.
 * Inheritance happens only where a field says `'inherit'`, never because one
 * is absent.
 */
export interface Fill {
  /** Omitted, the fill paints nothing. */
  paint?: Paint;
}

/**
 * The {@link Stroke.miterLimit} of a stroke that sets none. SVG's default, not
 * Canvas2D's 10, because the serializer omits the attribute when the field is
 * unset — so a kit stroke exported to SVG is read back by every other renderer
 * as 4, and a kit that used 10 would disagree with its own export.
 */
export const DEFAULT_MITER_LIMIT = 4;

/** Stroke style: a Paint plus structural line parameters. */
export interface Stroke {
  /** Omitted, the stroke paints nothing and keeps its width and dash for
   *  the next paint. The three states a field holds are under {@link Fill}. */
  paint?: Paint;
  /** World units, or `{ px }` for screen pixels — resolved against the
   *  accumulated transform at draw time, so it holds its on-screen thickness
   *  as the view zooms, in every direction even when one axis is zoomed more
   *  than the other. */
  width?: ScreenLength;
  /** Per `CanvasRenderingContext2D.setLineDash` — empty/omitted = solid. In
   *  the width's units: world, or screen pixels on a `{ px }` stroke, as SVG's
   *  `non-scaling-stroke` measures them. */
  dash?: number[];
  /** How far into `dash` each subpath starts, in the dash's units: SVG's
   *  `stroke-dashoffset` and Canvas2D's `lineDashOffset`. Negative starts
   *  before the pattern's beginning; a non-finite one reads as 0. */
  dashOffset?: number;
  /** The stretch of the path drawn; omitted, all of it. See {@link StrokeTrim}. */
  trim?: StrokeTrim;
  /** Marker at the first vertex of each open subpath, rotated to point back
   *  along the line (SVG's `auto-start-reverse`, as the only behavior). */
  markerStart?: MarkerRef;
  /** Marker at every interior authored vertex, on the bisector of the
   *  incoming and outgoing directions. Never insets the stroke. The head's
   *  anchor sits on the vertex, so a terminator such as `diamond` trails
   *  back from it; `dot` is the built-in centered on its vertex. */
  markerMid?: MarkerRef;
  /** Marker at the last vertex of each open subpath. */
  markerEnd?: MarkerRef;
  cap?: 'butt' | 'round' | 'square';
  join?: 'miter' | 'round' | 'bevel';
  /**
   * Miter join fallback threshold. When the miter length exceeds
   * `miterLimit * width / 2`, the join falls back to a bevel. Default
   * {@link DEFAULT_MITER_LIMIT}, SVG's 4.
   */
  miterLimit?: number;
  /** Where the stroke sits relative to the geometric edge. Default `'center'`. */
  align?: StrokeAlign;
  /**
   * Per-anchor RGBA, flat (length = 4 × countPathAnchors(path)). Each
   * value in 0..1. Arc-length interpolated across the tessellated ribbon
   * between consecutive anchors. When set, `paint` is still required —
   * its `opacity` (and color, as a placeholder) flow through the shader.
   * An anchor whose entry is missing (past the array's end) or not finite
   * takes the plain stroke paint, as `vertexWidths` falls back to `width`.
   * On text the renderer chooses the outlines: each glyph's anchors index
   * the array from 0, so the array is sized for one glyph's contour set, and
   * a glyph with more anchors takes the plain paint past its end.
   */
  vertexColors?: number[];
  /**
   * Per-anchor stroke width (length = `countPathAnchors(path)`). When set,
   * the tessellator interpolates each edge's distance from the path along
   * each segment to produce a tapered ribbon. An entry is a full width
   * centered on the path, or a `{ left, right }` pair giving each edge its own
   * distance — see {@link VertexWidth}, and read one through
   * `vertexHalfWidths`. Entries are world units, even on a `{ px }` stroke.
   * `width` is used as the fallback for any anchor whose entry, or side of
   * one, is missing, negative, or non-finite; a stroke whose `width` is 0
   * draws nothing, whatever these say. Pair with `pressureToWidth` to
   * derive widths from stylus input.
   *
   * The joins at either end of a segment whose width tapers along it by
   * more than `varyingWidthJoinThreshold` (default 1.5×) are forced to bevel
   * regardless of the `join` setting: a miter or round join is drawn from
   * edges running parallel to their segments, which a tapered segment's are
   * not. Two segments of even but different widths meeting at a corner keep
   * their join.
   */
  vertexWidths?: VertexWidth[];
  /**
   * The most a segment's width may taper along it, its wider end over its
   * narrower, for the joins at its ends to keep their `join` style; beyond
   * it they bevel. With a `{ left, right }` pair, the taper is the outer
   * edge's, against the stroke's half-width. Default 1.5. Ignored when
   * `vertexWidths` is absent.
   */
  varyingWidthJoinThreshold?: number;
  /**
   * A broad nib: the stroke is as wide as `width` moving across the nib and
   * `ratio` of that moving along it, an elliptical pen's width in between.
   * Multiplies `vertexWidths` where both are set.
   */
  nib?: StrokeNib;
}

/** A pen whose mark depends on the direction it moves, as a calligraphy
 *  pen's does. */
export interface StrokeNib {
  /** The nib's edge, in radians counterclockwise from the +x axis on screen
   *  (y down), as the measure readout reads angles. One that is not finite reads as 0. */
  angle: number;
  /** Thinnest over widest, 0..1: the width moving along the nib, as a
   *  fraction of the width moving across it. Clamped to 0..1; NaN reads as 1, a round nib. */
  ratio: number;
}

/**
 * The named line styles a `Stroke.dash` array reads as.
 *
 * `custom` is what an imported array that matches no preset reads as — it is
 * reportable, not authorable: there is no array it maps back to.
 */
export type StrokeDashStyle = 'solid' | 'dashed' | 'dotted' | 'custom';

/**
 * Dash and gap lengths of the presets, **as multiples of the stroke width**.
 *
 * SVG dash lengths are absolute, so a fixed pattern is a different style at
 * every width: `[6, 3]` is dots on a hairline and a railroad on a 20px
 * stroke. Scaling by the width is what makes "dashed" one style.
 */
export const STROKE_DASH_RATIOS = {
  dashed: [3, 2],
  dotted: [1, 2],
} as const satisfies Record<'dashed' | 'dotted', readonly [number, number]>;

/** `width` as a plain number — a `{ px }` width is read at scale 1, matching
 *  what an unresolved stroke reaching the tessellator gets. */
function dashWidth(width: number | { px: number } | undefined): number {
  const w = typeof width === 'object' ? width.px : (width ?? 1);
  return Number.isFinite(w) && w > 0 ? w : 1;
}

/**
 * The `Stroke.dash` array for a named style at `width`, or `undefined` for
 * `solid` — which is stored as no dash at all, not as an empty pattern.
 *
 * `custom` has no array of its own and returns `undefined`; a caller that
 * offers it as a choice should refuse the choice rather than call this.
 */
export function dashForStrokeStyle(
  style: StrokeDashStyle,
  width: number | { px: number } | undefined,
): number[] | undefined {
  if (style !== 'dashed' && style !== 'dotted') return undefined;
  const w = dashWidth(width);
  return STROKE_DASH_RATIOS[style].map((r) => r * w);
}

/**
 * The most dash and gap runs {@link dashPattern} lets a pattern cut one line
 * into. Past it a pattern is too fine to see as dashes, and walking it would
 * cost work without bound.
 */
export const MAX_DASH_RUNS = 100_000;

/**
 * What a `Stroke.dash` array draws, decided once for every reader of it: the
 * array itself when it is a pattern that advances along the line, `'solid'`
 * when it is absent, empty, has a negative entry or sums to zero (as SVG
 * reads those), and `'non-finite'` when any entry is NaN or infinite, which
 * draws no stroke at all. Given the `length` of the path it strokes, a pattern
 * that would cut it into more than {@link MAX_DASH_RUNS} runs is `'solid'` too.
 */
export function dashPattern(
  dash: readonly number[] | undefined,
  length?: number,
): readonly number[] | 'solid' | 'non-finite' {
  if (dash === undefined || dash.length === 0) return 'solid';
  if (!dash.every(Number.isFinite)) return 'non-finite';
  if (dash.some((v) => v < 0) || !dash.some((v) => v > 0)) return 'solid';
  if (length !== undefined) {
    const period = dash.reduce((a, b) => a + b, 0);
    if ((length / period) * dash.length > MAX_DASH_RUNS) return 'solid';
  }
  return dash;
}

/**
 * Where in `pattern` (one {@link dashPattern} returned) a line starts that sits
 * `phase` along it: `phase` wrapped into one cycle, `0` up to but not including
 * the period — twice the sum for an odd-length pattern, whose dashes and gaps
 * swap each pass. Negative and non-finite phases are read as SVG reads them.
 */
export function dashPhase(pattern: readonly number[], phase: number): number {
  if (!Number.isFinite(phase) || phase === 0) return 0;
  const cycle = pattern.reduce((a, b) => a + b, 0) * (pattern.length % 2 + 1);
  if (!(cycle > 0)) return 0;
  const wrapped = phase % cycle;
  if (wrapped >= 0) return wrapped;
  // A phase just below 0 wraps to the cycle itself once rounded, which is 0 again.
  const up = wrapped + cycle;
  return up < cycle ? up : 0;
}

/** `T` as {@link scaledDash} returns it: every field kept, and `dash` and `dashOffset` widened to `number[]` and
 *  `number`, since scaling them leaves no literal value standing. Each stays optional, or takes `undefined`, only
 *  where `T` let it. */
export type ScaledDash<T> = {
  [K in keyof T]: K extends 'dash' ? number[] | Extract<T[K], undefined> : K extends 'dashOffset' ? number | Extract<T[K], undefined> : T[K];
};

/** `stroke`'s dash and dash offset, each length multiplied by `k`: the two move together. */
export function scaledDash<T extends Pick<Stroke, 'dash' | 'dashOffset'>>(stroke: T, k: number): ScaledDash<T> {
  // Nothing to scale: `T`'s own `dash` and `dashOffset` are both absent, so the widened type holds it as it is.
  if (stroke.dash === undefined && stroke.dashOffset === undefined) return stroke as ScaledDash<T>;
  // A spread of a generic `T` is not something the compiler maps; this one replaces exactly the two widened fields.
  return {
    ...stroke,
    ...(stroke.dash ? { dash: stroke.dash.map((d) => d * k) } : {}),
    ...(stroke.dashOffset !== undefined ? { dashOffset: stroke.dashOffset * k } : {}),
  } as ScaledDash<T>;
}

/**
 * The style a stored `dash` reads as at `width`: `solid` wherever
 * {@link dashPattern} draws it solid, and `custom` for an array matching
 * neither preset, a non-finite one included.
 */
export function strokeDashStyleOf(
  dash: readonly number[] | undefined,
  width: number | { px: number } | undefined,
): StrokeDashStyle {
  const pattern = dashPattern(dash);
  if (pattern === 'solid') return 'solid';
  if (pattern === 'non-finite') return 'custom';
  const w = dashWidth(width);
  for (const style of ['dashed', 'dotted'] as const) {
    const preset = STROKE_DASH_RATIOS[style];
    // Tolerance is relative to the width: the presets are multiples of it, and
    // a round-tripped array carries the serializer's decimal trimming.
    if (pattern.length === preset.length && preset.every((r, i) => Math.abs(pattern[i] - r * w) <= w * 1e-3)) {
      return style;
    }
  }
  return 'custom';
}

/** Region a fill is clipped to. */
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
  shape: 'rectangle' | 'circle';
}
