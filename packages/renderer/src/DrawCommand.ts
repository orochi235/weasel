import type { Path, GlMat3, Rect } from '@weasel-js/geom';
import type { CommandStroke, CommandFill } from '@weasel-js/paint';
import type { InkCells, TextAlign, TextDirection, TextStyle } from '@weasel-js/text';
import type { ResolvedRun } from '@weasel-js/text';
import type { TextVerticalAlign } from '@weasel-js/text';
import type { ShaderProgramHandle, ShaderUniform } from './shaders/registerProgram';
import type { Effect } from './effects/types';
import type { TileTexture } from './retain/TileTextures';
import type { BlendFactors, CompositeOp } from './effects/compositeOp';

/** Every kind of command the renderer draws. */
export type DrawCommand =
  | PathDrawCommand
  | GroupDrawCommand
  | TextDrawCommand
  | TextLayerDrawCommand
  | ImageDrawCommand
  | SpritesDrawCommand
  | TileDrawCommand
  | ShaderDrawCommand;

/** Draw a path, filled and/or stroked. The workhorse command: every shape the
 *  kit draws that is not text, an image, or a custom shader is one of these. */
export type PathDrawCommand = {
  kind: 'path';
  path: Path;
  /** Stroke spec. Its `paint` takes what `fill` does. */
  stroke?: CommandStroke;
} & ({
  /** Solid, pattern, or gradient, resolved for the renderer. */
  fill?: CommandFill;
  vertexColors?: undefined;
} | {
  fill: CommandFill & { paint: NonNullable<CommandFill['paint']> };
  /**
   * Optional flat RGBA-per-path-anchor color array (length =
   * `4 × countPathAnchors(path)`, floats in 0..1), arc-length-interpolated
   * across the mesh between consecutive anchors.
   *
   * The fill supplies opacity. A solid paint multiplies the vertex colors,
   * so white preserves them. Gradient and pattern paints use the fill's opacity.
   */
  vertexColors: number[];
});

/** Draw a list of commands under a shared transform, opacity, color matrix
 *  and clip. Groups nest, and transform, opacity, color matrix, and clip
 *  accumulate down the stack (the `effects` field does not) — this is how a
 *  container node's transform reaches its descendants. */
export interface GroupDrawCommand {
  kind: 'group';
  transform?: GlMat3;
  /** Place the geometry while keeping local paints in the enclosing paint frame. Defaults to false. */
  keepPaintFrame?: boolean;
  alpha?: number;
  /**
   * Optional 4×5 color matrix (row-major, 20 numbers) — `out = M₄ₓ₄ * in + bias`.
   * Accumulated multiplicatively down the group stack. Defaults to identity.
   * `IDENTITY_COLOR_MATRIX.slice()`, edited, is one.
   */
  colorMatrix?: Float32Array | readonly number[];
  /** Optional clip path. When set, the renderer rasterizes this path into
   *  the stencil buffer before drawing `children`; the children paint only
   *  where the clip covers. Nested groups with clips intersect — a child
   *  cannot escape an ancestor's clip. At most 7 clips nest in one render
   *  target, and the renderer throws past that. A group with `effects`,
   *  `isolate` or a `composite` of its own draws its children into a target of
   *  their own, which starts a new count for them; the group's own clip counts
   *  against its parent's target.
   *
   *  On a group with `effects`, `isolate`, or a `composite` of its own, the
   *  clip cuts the finished surface as it is composited, as CSS runs a filter
   *  before `clip-path`: an effect reads what the children painted outside it.
   *  To hide that from the effect, put the clip on a child group. */
  clip?: Path;
  /**
   * Full-screen passes run over this group's own pixels, in order, before it
   * is composited into its parent.
   *
   * Unlike every other field here, this does not accumulate down the group
   * stack — it is a render-target boundary. The children draw into a buffer of
   * their own, each effect reads the previous one's output, and the result is
   * composited back under this group's `transform`, `alpha`, `colorMatrix`, its
   * own `clip`, and whatever clip encloses it. So a blur here blurs this group and nothing
   * around it, which is what a CSS `filter` on the canvas cannot do.
   *
   * An empty or absent list costs nothing: no buffer is allocated until a
   * group asks for one.
   */
  effects?: readonly Effect[];
  /**
   * Draw the children into a buffer of their own and composite it once, the
   * render-target boundary `effects` makes, with no pass run over it. `alpha`
   * and `colorMatrix` then apply to the finished surface, so overlapping
   * children do not show through each other as they do when each is faded on
   * its own. Costs a device-resolution buffer and a full-screen composite.
   */
  isolate?: boolean;
  /**
   * How the group's finished surface joins what is already drawn. Default
   * `source-over`. Any other operator isolates the group, and its composite
   * covers the whole target inside the enclosing clip, so an operator that
   * scales the destination by zero or by the source's alpha (`source-in`,
   * `source-out`, `destination-in`, `destination-atop`, and `copy`) also clears
   * everything the group left empty. See `leavesUncovered` for any operator or blend factors. Operators reading the destination's alpha need a target
   * that has one: a context created with `alpha: false` reads as opaque.
   */
  composite?: CompositeOp | BlendFactors;
  /**
   * Keep this group's pixels in a texture of its own, named by this id, and
   * composite that texture as one quad on later frames instead of drawing the
   * children again. They are drawn again when `children` is a different
   * array, or when anything else they were drawn under moves: the enclosing
   * transform, alpha, color matrix or clips, the frame's view matrix, the
   * drawing size, or a font, texture, paint kind or program the renderer serves.
   * So `children` must not be mutated once drawn, the rule a layer's cached
   * commands already follow.
   *
   * A move that only translates everything above the group — a pan — by a
   * whole number of device pixels composites the surface moved instead, while
   * what it drew covers the buffer; past that it is drawn again with a margin
   * of an eighth of the buffer each side. A move by a fraction of a pixel is
   * drawn straight through until it holds a frame. Not for a group holding a
   * custom shader (its quad is in screen pixels), a paint in screen units, or a
   * group whose effects do not say how far they reach (they may read any pixel
   * of the buffer): none of those moves with the transform, so they are drawn
   * straight through while it moves, as a layer whose margin does not fit
   * `retainBudget` is.
   *
   * The composite matches drawing the group to within 8-bit rounding, except
   * at a pixel where an edge of the group crosses an edge drawn beneath it: the
   * surface is resolved from its samples before it meets the canvas, so the
   * two edges' coverage no longer pairs up, and such a pixel can land a few
   * levels off.
   *
   * Worth it for a group of a few hundred commands or more that holds still
   * across frames; below that, drawing it is cheaper than the composite. A
   * surface covers the device pixels the children can paint, clamped to the
   * drawing buffer — all of it under a custom shader with its own vertex
   * shader or `effects` that do not say how far they reach — and is freed at the end of any
   * frame that does not draw its id. The renderer's `retainBudget` caps what
   * they hold together.
   *
   * A group with `effects` or `isolate` keeps the pixels its own surface
   * composites, effects run, so a still frame runs none of its passes. Its
   * effects buffer reaches past the drawing buffer as far as they read, so a
   * blurred layer follows a pan too.
   *
   * Ignored, and the group drawn as usual, inside another retained group,
   * where it or anything in it composites with something other than
   * `source-over`, which reads pixels a retained surface does not have, or
   * where anything in it is a custom shader reading device-pixel components of `gl_FragCoord` without directly
   * subtracting `u_fragOrigin` from each read, which a surface drawn in tiles would restart at each tile.
   */
  retain?: string;
  /**
   * The id this group's pixels carry into an id frame
   * (`WeaselRenderer.renderIds`): an integer from 1 to `MAX_PICK_ID`, or 0 to
   * claim its pixels for nothing, hiding the ids beneath. Absent inherits the enclosing group's; paint
   * with none above it carries none, and drawn `source-over` leaves the ids
   * beneath it as they were, so chrome drawn over a node does not hide it. A
   * `composite` that erases the drawing beneath erases its ids too, whether or
   * not the group carries one, and under an operator that clears what the group
   * left empty, outside the group's own paint as well.
   *
   * A pixel holds the id of the last thing carrying one to paint it with at
   * least the frame's `minAlpha`. Effects claim what they paint: a blur claims
   * the pixels it spreads into, with the id its children left there, else this
   * group's. So does a custom shader written as a WGSL `fragment()` or as GLSL
   * with one `main` and a single `vec4` output, as the preprocessor leaves it, so
   * macros may spell either. Any other, a whole WGSL module included, is one the
   * kit cannot wrap, as is GLSL that uses a macro the kit cannot expand (one
   * built with `#` or `##`) or a condition drivers could decide differently:
   * it writes no id and leaves the ids beneath it within the target it draws
   * into. Where it draws inside a group
   * with a buffer of its own (`effects`, `isolate` or its own `composite`),
   * that group's composite claims the pixels it painted with the group's id,
   * if the group has one. An ordinary frame ignores it.
   */
  pickId?: number;
  children: DrawCommand[];
}

/**
 * Text draw command. Renders one or more runs at (`x`, `y`) in the
 * enclosing group's space (screen space at the top level), optionally word-wrapping at `maxWidth`. `style` carries node-level
 * defaults (`lineHeight`, anti-alias width) that don't belong on individual
 * runs.
 */
export interface TextDrawCommand {
  kind: 'text';
  x: number;
  y: number;
  runs: ResolvedRun[];
  /** Wrap width. Absent never wraps. */
  maxWidth?: number;
  align?: TextAlign;
  /** What `start` / `end` resolve against, and the base direction of bidi
   *  reordering — see `LayoutRunsOptions.direction`. Default `style`'s. */
  direction?: TextDirection | 'auto';
  /** Spread each wrapped line across `width` — see `LayoutRunsOptions.justify`.
   *  `align` then sets only the lines it does not spread. Implied by
   *  `align: 'justify'`, whatever this holds. Default `false`. */
  justify?: boolean;
  /** Box width `align` resolves within, from `x`. Default `maxWidth`; with
   *  neither, `x` is the line's left edge, midpoint or right edge. */
  width?: number;
  style: TextStyle;
  /** Box height for vertical alignment. When set with `verticalAlign`,
   *  the laid-out block shifts within `[y, y+height]`. */
  height?: number;
  /** Default 'top' — the legacy top-anchored behavior. */
  verticalAlign?: TextVerticalAlign;
  /** The cells of the laid-out text that put ink down, for drawing some of its glyphs exactly where the whole text
   *  has them. The rest are laid out as ever and draw nothing. Not to be written to once drawn. Default all of them. */
  inkCells?: InkCells;
}

/**
 * Text kept on the GPU: every glyph of `texts`, drawn as drawing each of them
 * in turn would, but uploaded once as one instance a glyph and drawn in a call
 * or two a frame however the transform above it moves. Reach for it for a few
 * thousand glyphs or more that hold still across frames, such as a code view
 * or a log: a frame of unchanged text then costs the CPU nothing per glyph,
 * where a `TextDrawCommand` lays its glyphs out on the CPU every frame.
 *
 * Kept by the identity of `texts`, so `texts` and the commands in it must not
 * be mutated once drawn; hand over a new array for new text. It is uploaded
 * again when a glyph it shows becomes available, and freed at the end of any
 * frame that does not draw it.
 *
 * Each text is drawn as a `TextDrawCommand` instead, every frame, while the
 * layer holds what the instances cannot carry: an underline, strikethrough or
 * overline, a stroke, a fill that is not a solid color, a color glyph, or a
 * glyph large enough on screen to be drawn from its outline
 * (`textOutlineMinScreenSize`) in a face that has one.
 */
export interface TextLayerDrawCommand {
  kind: 'text-layer';
  texts: readonly TextDrawCommand[];
}

/**
 * Image draw command — renders `image` at the rect (x, y, width, height), in
 * the enclosing group's space (screen space at the top level).
 * The image is stretched to fit; no tiling. Use a pattern Paint on a path
 * for tiling.
 */
export interface ImageDrawCommand {
  kind: 'image';
  /** A bitmap, holding its pixels premultiplied (the `createImageBitmap`
   *  default) or straight (`premultiplyAlpha: 'none'`): both draw the same. */
  image: ImageBitmap;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity?: number;
  /** Magnification filter. `'linear'` (default) smooths; `'nearest'` shows
   *  device pixels as hard squares — required by anything magnifying a
   *  framebuffer readback, where blur destroys the point of the readback. */
  sampling?: 'linear' | 'nearest';
  /** Sub-rectangle of `image` to draw, in bitmap pixels from the top-left.
   *  Omitted draws the whole bitmap. Not range-checked: a rect past the edge
   *  samples outside [0..1], which CLAMP_TO_EDGE smears. With
   *  `sampling: 'linear'` the filter reaches half a texel beyond `source`, so
   *  atlas frames need a gutter (see `SpriteSheet.spacing`) or `'nearest'`.
   *  A draw that samples a subset of the bitmap skips mipmaps to avoid
   *  blending neighboring pixels. A full-image source can sample mipmaps. */
  source?: Rect;
  /** Mirror the sampled region within the destination rect. The quad does not
   *  move — a flipped draw covers exactly the pixels an unflipped one does. */
  flipX?: boolean;
  flipY?: boolean;
}

/**
 * Draw a tile the renderer baked (`WeaselRenderer.tiles.bake`) over `x, y, width, height`, sampling
 * `source` of it, bilinearly. It joins the image runs a frame's quads are drawn in. A tile released or
 * lost to a context loss draws nothing.
 */
export interface TileDrawCommand {
  kind: 'tile';
  tile: TileTexture;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The part of the tile to sample, in texels from its top-left. Omitted samples all of it. */
  source?: Rect;
  opacity?: number;
}

/** Floats per sprite in `SpritesDrawCommand.sprites`. */
export const SPRITE_STRIDE = 9;

/**
 * Draw many quads sampling one bitmap — an atlas, a sprite sheet, a wall of
 * thumbnails. The same picture as a run of `ImageDrawCommand`s the renderer
 * would coalesce anyway, handed over already packed so it never walks a
 * command object per quad. Sprites never sample mipmaps, so a whole bitmap
 * drawn at half size or smaller can alias. Reach for it past a few thousand sprites: at
 * 20,000 the object walk is about half the frame.
 *
 * The sprites are one run: they share a texture, a filter, and whatever group
 * transform, alpha, color matrix and clip are live. Anything varying per
 * sprite is in the array.
 */
export interface SpritesDrawCommand {
  kind: 'sprites';
  image: ImageBitmap;
  /** Magnification filter for the whole run, as `ImageDrawCommand.sampling`. */
  sampling?: 'linear' | 'nearest';
  /**
   * `SPRITE_STRIDE` floats per sprite:
   * `dx, dy, dw, dh, sx, sy, sw, sh, opacity`.
   *
   * Destination is in the group's coordinates; source is in bitmap pixels,
   * like `ImageDrawCommand.source`. The source point `sx, sy` lands at `dx, dy`.
   * A negative `sw` or `sh` starts at the far edge of the cell. For example,
   * mirror the cell at x = 16 with width 8 using `sx = 24, sw = -8`. A trailing
   * partial sprite is ignored.
   */
  sprites: Float32Array;
}

/**
 * Custom shader draw command. The renderer generates a quad over `bounds`
 * and runs the consumer's fragment shader. A program can supply its own vertex shader.
 *
 * `uniforms` keys must match active uniforms in either shader stage. Omitted
 * custom uniforms read as zero, and omitted samplers are unset.
 * The kit sets `u_bounds`, `u_view`, `u_proj`, `u_screenToLocal`,
 * `u_worldOrigin`, `u_worldPhase`, `u_fragOrigin` and `u_fragOriginTop` (WGSL's
 * `kit.fragOrigin`), and on WGSL also `u_weaselId`, `u_weaselIdMap`,
 * `weasel_colorAlpha`, `weasel_colorMatrix` and `weasel_colorBias`; `registerProgram`
 * says what each means. `uniforms` is written after them, so a key naming one
 * of them replaces the kit's value, except that in an id frame the kit writes
 * `u_weaselId` and `u_weaselIdMap` last, from the group's `pickId`. Leave all
 * of them out.
 *
 * `program` is the handle the module-level `registerProgram()` returned. Each
 * renderer compiles it the first time it draws one, so a layer emits this
 * command with nothing set up on the canvas or the renderer beforehand.
 *
 * The kit applies enclosing group alpha and color matrices to WGSL `fragment()`
 * and GLSL fragment shaders it can wrap. Full WGSL modules and GLSL shaders
 * the kit cannot wrap must apply those operations themselves.
 */
export interface ShaderDrawCommand {
  kind: 'shader';
  program: ShaderProgramHandle & { readonly effect?: undefined };
  uniforms: Record<string, ShaderUniform>;
  /** Per-axis world period for u_worldPhase. Zero or a non-finite value leaves that axis unreduced. */
  worldPeriod?: readonly [number, number];
  /** Screen-space bounds in CSS pixels. The built-in vertex shader limits
   *  coverage to this rect. A custom vertex shader controls its own coverage. */
  bounds: Rect;
}
