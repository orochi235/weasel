/**
 * Public types for `@weasel-js/svg`: a node model (`SvgNode`) that mirrors
 * the SVG element tree but uses weasel-native leaf data (`Path`, `Paint`)
 * for geometry and paint.
 */

import { identity, type Affine, type Rect } from '@weasel-js/geom';
import type { SvgMediaEnvironment } from './stylesheets/media';
import type {
  Path, Paint, MarkerEntry, MarkerRef, PoseLinear, ScreenLength, Stroke, StrokeAlign, Fill, StrokeNib, VertexWidth, BooleanShapeOp,
} from '@weasel-js/core';
import type { StyledRun, TextStyle, TextVerticalAlign, TextFit } from '@weasel-js/text';
import type { Clip } from '@weasel-js/animator';
import type { AnimatedShape, AnimatedTransform, SvgAnimatedFrom } from './binder/animationTypes';
import type { NamespaceMeta } from './meta/namespaceMeta';
import type { SvgPathNode } from './geometry/pathNode';
import type { SvgDraftPose } from './unpack/draftPose';

export type { AnimatedShape, AnimatedTransform, SvgAnimatedFrom, SvgAnimatedPaint, SvgLatentStroke } from './binder/animationTypes';

export type { NamespaceMeta, NamespacedContent, NamespacedElement, NamespacedRef } from './meta/namespaceMeta';

/**
 * 2x3 affine matrix in SVG's `matrix(a b c d e f)` order, mapping
 * `[x', y'] = [a*x + c*y + e, b*x + d*y + f]`. It is geom's `Affine`, so the
 * two are interchangeable without a conversion.
 */
export type Matrix = Affine;

/** Core's type, re-exported. */
export type { ScreenLength };

/** The identity matrix. */
export const IDENTITY_MATRIX: Matrix = identity();

/**
 * A paint in the SVG sense: explicit `none`, a solid color, or a weasel-native
 * gradient `Paint`. Solid colors are normalized to `#rrggbb` strings, with
 * opacity carried separately.
 */
export type SvgPaint =
  | { kind: 'none' }
  | { kind: 'solid'; color: string; opacity?: number }
  | {
    kind: 'gradient';
    paint: Paint;
    /** A gradient held in the document's space while its element is drawn under a frame (`SvgPathNode.frame`) or a
     *  group's `transform`: the map from its coordinates into the element's, which neither stretches. The identity on
     *  a framed node, whose content is in the document's coordinates; the inverse of what the element is written
     *  under there, as a `gradientTransform` on a def marked `wzl:held`. */
    held?: Matrix;
  };

/** Stroke description: a paint plus structural line parameters. */
export interface SvgStroke {
  paint: SvgPaint;
  /** World units, or `{ px }` for a width that holds its rendered thickness
   *  however the document is scaled — SVG's `vector-effect="non-scaling-stroke"`. */
  width: ScreenLength;
  opacity?: number;
  /** `stroke-linecap`. Default per SVG spec is `'butt'`. */
  cap?: 'butt' | 'round' | 'square';
  /** `stroke-linejoin`. Default per SVG spec is `'miter'`. SVG's `arcs` / `miter-clip` map to `'miter'` with a warning. */
  join?: 'miter' | 'round' | 'bevel';
  /** `stroke-dasharray` as a flat number array. Odd-length inputs are doubled per SVG spec. */
  dash?: number[];
  /** `stroke-miterlimit`. Unset, 4: SVG's default and the renderer's. */
  miterLimit?: number;
  /** The kit stroke's `align`. SVG has no stroke alignment, so the serializer
   *  writes an aligned path stroke as its outline, and reads the alignment
   *  back from the private namespace. A group's is written centered, with a
   *  warning. */
  align?: StrokeAlign;
  /** `marker-start` / `marker-mid` / `marker-end` as the kit's `MarkerRef`: the
   *  bare `url(#id)` key, or a key with the `size` the serializer writes into a
   *  def of its own. */
  markerStart?: MarkerRef;
  markerMid?: MarkerRef;
  markerEnd?: MarkerRef;
  /** The kit stroke's `vertexWidths` and `nib`. SVG has no variable width, so
   *  the serializer writes such a stroke's outline as a filled shape after the
   *  path, and keeps these in the private namespace for the parser. An entry
   *  of `vertexWidths`, or one side of a pair, that is not a number of zero or
   *  more takes `width`. */
  vertexWidths?: VertexWidth[];
  nib?: StrokeNib;
  /** The kit stroke's `varyingWidthJoinThreshold`, kept beside `vertexWidths` in the private namespace. */
  varyingWidthJoinThreshold?: number;
  /** The kit stroke's `trim`, measured along the path as written. SVG has no
   *  trim, so the serializer strokes only the span it draws; `parseSvg` sets it only on an outlined stroke, which
   *  keeps it in the private namespace. */
  trim?: Stroke['trim'];
  /** `stroke-dashoffset`, the kit stroke's `dashOffset`: how far into its
   *  pattern each subpath starts. A trimmed run that starts mid-pattern is
   *  written with its own phase added. */
  dashOffset?: number;
}

/**
 * Which of a node's paints its own element sets none of, so that it takes the
 * paint of the enclosing `<g>` that does. Its `fill` and `stroke` still hold
 * what that resolves to.
 */
export interface SvgInherits {
  fill?: true;
  /** Set only when the element sets no `stroke-*` or `marker-*` property
   *  either: the stroke is taken whole. */
  stroke?: true;
}

export type { SvgPathNode };

/**
 * Group node: an SVG `<g>`. Parsing collapses any `transform` attribute onto
 * the descendants' geometry, so a parsed group never has one. On serialize, a
 * non-identity `transform` is emitted as `matrix(a b c d e f)`.
 */
export interface SvgGroupNode {
  kind: 'group';
  children: SvgNode[];
  transform?: Matrix;
  /** Clips the group's contents. Serializes to a `<clipPath>` def plus
   *  `clip-path="url(#id)"`, and lives in the same space as `children` —
   *  SVG applies the group's own `transform` to the clip as well.
   *  A `<clipPath>` of more than one shape parses back as no clip: SVG
   *  unions them and a `Path` holds one outline. */
  clip?: Path;
  opacity?: number;
  /** The fill its children take when they set none — written as the group's
   *  own `fill`. Absent when it states nothing, which leaves an enclosing group's
   *  to reach its children; `{ kind: 'none' }` keeps that from them. */
  fill?: SvgPaint;
  /** As `fill`, for the stroke: a `paint` of kind `'none'` is a stroke the group turns off. */
  stroke?: SvgStroke;
  inherits?: SvgInherits;
  /** Kept by `ParseOptions.keepHidden` from content SVG does not render:
   *  `display="none"` here, or a leaf under `visibility="hidden"`. Written
   *  back as `display="none"`. */
  hidden?: boolean;
  /** Set on the `<g>` of a boolean group's children, which follows the path
   *  the group draws: the operation that path is of them. Written as
   *  `data-weasel-boolean`; `parseSvg` keeps such a `<g>` hidden even without
   *  `keepHidden`. */
  boolean?: BooleanShapeOp;
  /** Set on the group a text node with a background is written as (`svgLeafFromKit`), which
   *  `svgNodesToKitDrafts` reads back as that one text node. Written as `data-weasel-text-frame`. */
  textFrame?: true;
  /** Set on the group a kit group that paints its box is written as (`svgNodesFromKit`): the box,
   *  then a group of its content. `svgNodesToKitDrafts` reads it back as that one group. Written as
   *  `data-weasel-group-box`. */
  groupBox?: true;
  /** The element's `id`, which an animation or a stylesheet names it by. A copy a `<use>` draws
   *  has none, as it is not the element. */
  id?: string;
  /** Set on a node in a copy `svgNodesFromKit` writes (a container's `copiesFromPose`): the `id` of the node it
   *  repeats. The copy has an `id` of its own, and an animation or a `decorate` naming the source applies to it too. */
  copyOf?: string;
  /** Set on the group a parse makes to clip one element's node: the `id` of that element, which the node in it has.
   *  An animation of the element's transform moves this group, its clip with it. */
  standsFor?: string;
  /** Set on the group a parse makes around what an element whose `display` is animated draws, where `display="none"` hides
   *  it or a `<use>` draws a copy of it: the element's `id`. The animation shows and hides this group. */
  shownBy?: string;
  /** The animated elements its paint properties come from, where a clip moves them: its own
   *  element's or a group's it inherits from. */
  animatedFrom?: SvgAnimatedFrom;
  /** Opaque per-element bag for declared namespaces. See `NamespaceMeta`. */
  meta?: NamespaceMeta;
}

/**
 * Text leaf node: a bounding box plus text content, optional per-range
 * `runs`, and an optional `TextStyle` for the node-wide defaults.
 *
 * Native `<text>` has no width or height, so the serializer writes the box
 * as `data-weasel-width` / `data-weasel-height`. External SVG text, lacking
 * them, imports with the width the kit's text layout measures — an em-based
 * estimate when no registered font can — and
 * `height = fontSize * lineHeight * (lineCount || 1)`.
 *
 * `x` here is always the box's left edge. In the SVG it is the
 * `text-anchor` point, and the parser and serializer convert between them.
 */
export interface SvgTextNode {
  kind: 'text';
  x: number;
  y: number;
  width: number;
  height: number;
  /** Plain text. When `runs` is set, `runsToPlainText(runs)` must equal `text`. */
  text: string;
  /** Per-range styling. */
  runs?: StyledRun[];
  /** Node-wide typography. */
  style?: TextStyle;
  /** Where the laid-out text sits inside the box — `kit:text`'s
   *  `data.verticalAlign`. SVG text has no box to align in, so weasel's reader
   *  takes this from `data-weasel-vertical-align`. Given a `textLayout`, the
   *  serializer writes the lines where the alignment puts them, for every
   *  reader; without one, other readers draw the text top-aligned, with a
   *  warning. */
  verticalAlign?: TextVerticalAlign;
  /** `kit:text`'s `data.fit`. `serializeSvg` writes the text at the size it
   *  resolves to, which is what is read back. */
  fit?: TextFit;
  /**
   * Node-wide glyph paint, as the kit's `Fill` / `Stroke` rather than
   * the path nodes' `SvgPaint`. `StyledRun.fill` / `.stroke` override these
   * per range.
   *
   * `null` is SVG's `fill="none"`: outline-only text, painted by its stroke
   * alone. Absent takes the default black.
   */
  fill?: Fill | null;
  stroke?: Stroke;
  /** Set where a gradient of its fill, its stroke, or a run's is held in the document's space (`SvgPaint.held`) under
   *  a transform that would stretch it: the map from that space into the element's own coordinates, for every linear,
   *  radial, or conic one whose `units` place it there. One with `units: 'local'` is in the element's own. */
  held?: Matrix;
  inherits?: SvgInherits;
  /** Element-level opacity (`opacity="..."`), 0..1. */
  opacity?: number;
  /** Element-level rotation in **radians**, pivoting around the unrotated
   *  AABB center `(x + width/2, y + height/2)`. Emitted as SVG
   *  `transform="rotate(angleDegrees cx cy)"`. */
  rotation?: number;
  /** The skew or per-axis scale the box, `rotation`, and flips cannot hold,
   *  applied about the box center inside the rotation; see `PoseLinear`.
   *  With one, the element is written with its whole frame as a
   *  `transform="matrix(...)"`. */
  transform?: PoseLinear;
  /** For one under an element whose animated `transform` is singular, such as `scale(0)`: its box, `rotation`, and
   *  `transform` through the transforms above that element, which the element's samples move, where its own hold it
   *  collapsed. */
  unbaked?: SvgDraftPose;
  /** Kept by `ParseOptions.keepHidden` from content SVG does not render:
   *  `display="none"` here, or a leaf under `visibility="hidden"`. Written
   *  back as `display="none"`. */
  hidden?: boolean;
  /** The element's `id`, which an animation or a stylesheet names it by. A copy a `<use>` draws
   *  has none, as it is not the element. */
  id?: string;
  /** Set on a node in a copy `svgNodesFromKit` writes (a container's `copiesFromPose`): the `id` of the node it
   *  repeats. The copy has an `id` of its own, and an animation or a `decorate` naming the source applies to it too. */
  copyOf?: string;
  /** The animated elements its paint properties come from, where a clip moves them: its own
   *  element's or a group's it inherits from. */
  animatedFrom?: SvgAnimatedFrom;
  /** Beside `runs`, one per run: the animated `fill-opacity` and `stroke-opacity` reaching the paints a run holds
   *  of its own, where a clip moves them, each `alpha` all that paint shows but the animated value. `null` for a
   *  run no animated one reaches, a run that states its own static `fill-opacity` among them. The node's own
   *  `animatedFrom` reaches only its own `fill` and `stroke`. */
  runsAnimatedFrom?: (SvgAnimatedFrom | null)[];
  /** Opaque per-element bag for declared namespaces. See `NamespaceMeta`. */
  meta?: NamespaceMeta;
}

/**
 * Raster-image leaf — an SVG `<image>`. `href` is the element's `href` (or
 * legacy `xlink:href`) verbatim: an external URL or a `data:` URI. The
 * package neither fetches nor decodes it.
 *
 * SVG's `preserveAspectRatio` is not modeled; the box is taken literally.
 *
 * With a `source` rect or a flip, the element is written as a `<g
 * data-weasel-image>` holding a nested `<svg>` viewport at the box, whose
 * `viewBox` is the source window over a unit-square `<image>` — plain SVG 1.1,
 * which `parseSvg` reads back as one image node. So is each of several images
 * embedding the same data, which is written once as an `<image>` in `<defs>`
 * and drawn from there by a `<use>`.
 */
export interface SvgImageNode {
  kind: 'image';
  href: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The part of the bitmap drawn into the box, as fractions of the bitmap's
   *  width and height from its top-left. Omitted draws the whole bitmap.
   *  Fractions rather than bitmap pixels because this package never decodes
   *  the image, so it cannot know its size. */
  source?: Rect;
  /** Mirror the drawn region within the box, as `ImageDrawCommand` does. The
   *  box does not move. */
  flipX?: boolean;
  flipY?: boolean;
  /** `'nearest'` shows the bitmap's pixels as hard squares when enlarged, as `ImageDrawCommand.sampling` does, and is
   *  written as `image-rendering="pixelated"`. Default `'linear'`. A kit image node has no such field, so
   *  `svgNodesToKitDrafts` reports it to its `onWarn` and drafts the image without it. */
  sampling?: 'linear' | 'nearest';
  /** Element-level opacity (`opacity="..."`), 0..1. */
  opacity?: number;
  /** Element-level rotation in **radians**, pivoting around the unrotated
   *  AABB center `(x + width/2, y + height/2)`. Emitted as SVG
   *  `transform="rotate(angleDegrees cx cy)"`. */
  rotation?: number;
  /** The skew or per-axis scale the box, `rotation`, and flips cannot hold,
   *  applied about the box center inside the rotation; see `PoseLinear`.
   *  With one, the element is written with its whole frame as a
   *  `transform="matrix(...)"`. */
  transform?: PoseLinear;
  /** For one under an element whose animated `transform` is singular, such as `scale(0)`: its box, `rotation`, and
   *  `transform` through the transforms above that element, which the element's samples move, where its own hold it
   *  collapsed. */
  unbaked?: SvgDraftPose;
  /** Kept by `ParseOptions.keepHidden` from content SVG does not render:
   *  `display="none"` here, or a leaf under `visibility="hidden"`. Written
   *  back as `display="none"`. */
  hidden?: boolean;
  /** The element's `id`, which an animation or a stylesheet names it by. A copy a `<use>` draws
   *  has none, as it is not the element. */
  id?: string;
  /** Set on a node in a copy `svgNodesFromKit` writes (a container's `copiesFromPose`): the `id` of the node it
   *  repeats. The copy has an `id` of its own, and an animation or a `decorate` naming the source applies to it too. */
  copyOf?: string;
  /** The animated elements its paint properties come from, where a clip moves them: its own
   *  element's or a group's it inherits from. */
  animatedFrom?: SvgAnimatedFrom;
  /** Opaque per-element bag for declared namespaces. See `NamespaceMeta`. */
  meta?: NamespaceMeta;
}

/** Any node of a parsed SVG tree. */
export type SvgNode = SvgPathNode | SvgGroupNode | SvgTextNode | SvgImageNode;

/** Options for {@link parseSvg}. */
export interface ParseOptions {
  /**
   * Map of prefix → URI for XML namespaces the caller wants surfaced.
   * Attributes and child elements in a declared namespace are collected
   * into `SvgNode.meta` (per element) or `ParseResult.documentMeta` (root).
   * Content in an undeclared namespace is dropped. The scene vocabulary
   * (`wzs`, `SCENE_META_NAMESPACES`) is always collected, under `wzs` alone:
   * another prefix for its URI, or another URI for `wzs`, is warned of and not used.
   */
  namespaces?: Record<string, string>;
  /**
   * The media `@media` rules and `<style media>` are evaluated against. A
   * parse is one static render: by default a `screen` whose viewport is the
   * root's `width` / `height` (else its `viewBox`, else 300 × 150), with a
   * light color scheme and no hover or pointer. Fields given here replace
   * those defaults.
   */
  media?: Partial<SvgMediaEnvironment>;
  /**
   * Keep `display="none"` and `visibility="hidden"` content, each node marked
   * `hidden`, so a file's hidden layers survive the import. By default it is
   * left out, as a renderer leaves it out.
   */
  keepHidden?: boolean;
}

/** Output of {@link parseSvg}. */
export interface ParseResult {
  nodes: SvgNode[];
  /** Non-fatal notices (unsupported elements, unrecognized attributes). */
  warnings: string[];
  /** Set when the text is not an SVG document at all — malformed XML, or a root that is not `<svg>` — so
   *  the empty `nodes` is no drawing rather than an empty one. The same text is the one warning. */
  error?: string;
  /** The root's namespaced attributes and children, for declared namespaces. */
  documentMeta?: NamespaceMeta;
  /** Root `viewBox` attribute, parsed from `"x y width height"`. */
  viewBox?: Rect;
  /** Root `width` attribute in user units when present, an absolute CSS unit converted at 96 per inch. */
  width?: number;
  /** Root `height` attribute in user units when present, converted as `width` is. */
  height?: number;
  /** Text content of the first `<title>` child of `<svg>`, when present. */
  title?: string;
  /**
   * An entry for each document `<marker>` a stroke references under a key the
   * marker registry does not know, under the key the strokes in `nodes` give
   * it. Those strokes carry the marker themselves (`MarkerRef`'s `drawing`)
   * and draw it as they are; registering an entry here (`registerMarker`) is
   * for using it by key on other strokes, with the `size` the strokes in `nodes` give it where they do.
   */
  markers?: MarkerEntry[];
  /**
   * The document's animation as a clip: its SMIL (`<animate>`, `<set>`, `<animateTransform>`,
   * `<animateMotion>` as `<node id>.transform.motion`, `<animateColor>`) and its CSS animations
   * (under `css-N` ids). Each track names
   * what it moves as `<node id>.<attribute>`, or `<node id>.transform.<type>` with the type's
   * numbers (`rotate` is `[angle, cx, cy]`); an element's second and later `<animateTransform>` of
   * one type is `<node id>.transform.<type>.<n>`, `n` counting from the first, which keeps the plain
   * name, so each stacks on its own. Colors are RGBA in 0..1. An animated `d` names the
   * interpolation `svg-path`, and a CSS animation of a color whose alpha changes names `svg-color`, which mixes
   * two premultiplied; `svgClipBinder` supplies both. A `fill` or `stroke` value of the empty list is the element's
   * own paint, where that is no color: `none`, or a gradient. An animated element with no `id` is given one, `smil-1` and on. What
   * the clip cannot carry is among `warnings`.
   */
  clip?: Clip;
  /**
   * Each shape `clip` animates, by id, as it was before parsing lowered it: what `svgClipBinder`
   * lowers a sampled geometry or paint-opacity value against.
   */
  animatedShapes?: Readonly<Record<string, AnimatedShape>>;
  /** Each element whose `transform` `clip` animates, by id: what `svgClipBinder` moves its drafts' poses by. */
  animatedTransforms?: Readonly<Record<string, AnimatedTransform>>;
}

export type { SerializeOptions, SvgTextMode } from './write/serializeOptions';
