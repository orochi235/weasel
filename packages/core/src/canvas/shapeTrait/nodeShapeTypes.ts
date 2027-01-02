/** The types a node painter is written against; `nodeShapeRegistry.ts` holds the registries and `NodeShape.ts` the lookups. */
import type { Path, Scale2 } from '@weasel-js/geom';
import type { VertexColorChannel } from '@weasel-js/animator';
import type { Stroke, StrokeTrim } from '@weasel-js/paint';
import type { DrawCommand } from '@weasel-js/renderer';
import type { Node } from 'core/scene/types';
import type { InheritedPaint } from 'core/scene/nodeFields/inheritedPaint';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { View } from 'core/viewport/view';
import type { NodeShapes } from './nodeShapeRegistry';
import type { NodeOutline, NodeOutlineCtx } from './nodeOutline';
import type { EffectItem } from 'core/scene/pathEffects/source';
import type { Ladder, RungId } from '../lod/ladder';

/** Optional per-call paint context, threaded through `defaultDrawOne`'s fourth argument. Lets
 *  a rendering entry point override ambient environment reads; custom painters may ignore it
 *  entirely. */
export interface NodePaintCtx {
  /** Override bitmap resolution for image nodes. When set it is authoritative:
   *  the global `imageCache` is not consulted, and an `undefined` result
   *  paints the deterministic grey placeholder outline (never the ambient
   *  load-status error variant). */
  resolveImage?: (node: Node<unknown, string, unknown>) => ImageBitmap | undefined;
  /** Device pixels per world unit where this paint will land — the view's
   *  scale times the device-pixel ratio. `defaultDrawOne` fills it from its
   *  view when absent. Lets a painter size resolution-dependent work, such as
   *  re-rasterizing an SVG image; one that has no such work ignores it. */
  pixelScale?: number;
  /** The view scale, `meanScale(view.scale)`, that a `{ px }` length the
   *  painter lays out resolves against, such as a text node's `{ px }`
   *  `fontSize`. Absent is 1. */
  scale?: number;
  /** The view's zoom on each axis, from the same view as `scale`: what a painter drawing a screen-sized mark
   *  that must keep its shape under unequal zoom maps its pixel offsets through (geom's `standoff`). Absent
   *  with no view, or where a caller gives its own `scale`; a painter then takes `scale` on both axes. */
  viewScale?: Scale2;
  /** The node's derived path, resolved before painting by the `drawOne`
   *  wrapper of whichever scene or adapter is drawn: `paint` has no handle on
   *  either, and deriving needs the dependencies' poses. **Absent** for a node that derives from nothing —
   *  the wrapper hands such a node the caller's own ctx untouched. `null`
   *  means the node derives but has nothing to draw. */
  derivedPath?: Path | null;
  /** A node's animated per-anchor colors: given the colors a painter would paint
   *  on `channel`, the colors to paint instead. **Absent** when nothing animates
   *  the node. The kit's path painters apply it; see `withPaintOverrides`. */
  vertexColors?: (
    channel: VertexColorChannel,
    base: readonly number[] | undefined,
  ) => readonly number[] | undefined;
  /** A node's animated stroke trim: given the trim a painter would draw, the
   *  trim to draw instead. **Absent** when nothing animates the node. The
   *  kit's path painters apply it to the drawn stroke and never to picking;
   *  see `withPaintOverrides`. */
  trim?: (base: StrokeTrim | undefined) => StrokeTrim | undefined;
  /** What the node's `'inherit'` fill and stroke resolve to, looked up from
   *  its containers by the scene's `drawOne` wrapper. **Absent** for a node
   *  that inherits nothing. Hand it to `resolveFill` / `resolveStroke`. */
  inherited?: InheritedPaint;
  /** The painters the caller resolves through — the scene's, `nodeShapesOf(scene)` — for a
   *  painter that asks after another node's shape. Absent, `defaultNodeShapes`. */
  shapes?: NodeShapes;
  /** The representation the walk chose for the node by its size on screen (`Ladder`), when it has
   *  more than one. Absent is `'full'`. `defaultDrawOne` draws `'box'` and `'none'` itself and hands
   *  a painter's own rung to that rung's `paint`. */
  rung?: RungId;
  /** Stands for the view the paint is for, the same object every frame of it: what a rung that keeps a summary of its
   *  node keys it by, so each view's is its own. Handed to a rung of a painter's own; absent for a render that is no
   *  view's frame, as an export's or a tile's. */
  viewKey?: object;
}

/**
 * Per-node draw function — the scene-slot `drawOne` signature shared by
 * `<SceneCanvas>`, `renderSceneToCanvas` and `renderSceneToPixels`, so a
 * consumer can reuse one callback across a main canvas and a detached view.
 *
 * Called once per node in the walk, except while a node fades between two
 * rungs of its ladder: then it is called twice in that visit, once for each
 * rung (`ctx.rung`), and the two results are drawn blended. Returned commands are world-space; the
 * caller applies the view transform at the group level. `ctx` is supplied by
 * the scene-aware wrappers — see {@link NodePaintCtx}.
 */
export type SceneViewDrawOne<TData, TLayer extends string, TPose> = (
  node: Node<TData, TLayer, TPose>,
  pose: TPose,
  view: View,
  ctx?: NodePaintCtx,
) => DrawCommand[];

/** A painter for one kind of node: which nodes it claims, and the draw
 *  commands it emits for them. Registering one is how a consumer teaches the
 *  default renderer to draw its own node kinds. */
export interface NodeShapeEntry<TData = unknown, TPose = unknown> {
  /** Names the painter in errors and debugging, and is unique within a registry: a different painter
   *  under an id it holds throws unless registered with `replace`. Unregistering goes by the disposer
   *  `register` returns. Pick something descriptive: `'kit:image'`, `'app:gem'`, etc. */
  id: string;
  /** Returns true when this painter renders the node. The first matching
   *  painter wins: `'high'` ones first, then the kit's built-ins, then
   *  `'normal'` ones, then the path-pose and rect fallbacks. The kit's own
   *  painters also require a rect-shaped pose, since their geometry reads
   *  `x`/`y`/`width`/`height` off it. */
  matches(node: Node<TData, string, TPose>): boolean;
  /** Emits the draw commands for the node's primary visual.
   *
   *  **The returned array belongs to the painter.** Callers must treat it as
   *  immutable and copy before appending — a painter is free to memoize its
   *  command list, and an in-place `push` would grow that list on every frame. */
  paint(node: Node<TData, string, TPose>, pose: TPose, ctx?: NodePaintCtx): DrawCommand[];
  /** Optional: the node's silhouette path from its pose. Used by clipping (a node's
   *  `clip: 'outline'`), by non-rect hit-testing, and by
   *  lasso/area-select. Painters whose visual has no meaningful closed silhouette
   *  leave this undefined. */
  silhouette?(
    node: Node<TData, string, TPose>,
    pose: TPose,
    ctx?: NodeSilhouetteCtx,
  ): Path | null;
  /** Optional: how the silhouette is inked — whether the interior is filled,
   *  and how wide the outline is. Read by picking, so that an unfilled shape
   *  is grabbable by its outline rather than by its empty middle.
   *
   *  Picking runs on every pointer move, so keep it to cheap field reads.
   *  Painters that leave it undefined are treated as {@link DEFAULT_INK}: the
   *  whole silhouette interior is grabbable and the outline adds nothing.
   *
   *  `ctx.scale` carries the view scale; a reach measured on screen, such as
   *  a `{ px }` stroke's, is reported in `outsetPx`, never in `outset`. */
  ink?(node: Node<TData, string, TPose>, pose: TPose, ctx?: NodeInkCtx): NodeInk | null;
  /** Optional: a box enclosing every pixel `paint` can put down for this node,
   *  stroke, markers and miter spikes included, in the frame `paint` emits in
   *  — before the pose's rotation is applied around it.
   *
   *  Culling reads it to skip `paint` for a node outside the view, so a box
   *  that is too small makes the node vanish before it reaches the screen
   *  edge. Leave it undefined, or return `null`, when no cheap conservative
   *  answer exists (text-tools' `kit:text` has none short of laying out its glyphs); such
   *  a node is always painted. Same cheap-reads rule as `ink`. */
  bounds?(node: Node<TData, string, TPose>, pose: TPose, ctx?: NodeInkCtx): Bounds | null;
  /** A bounds box at one scale encloses the paint at every larger scale on the same view axes. */
  boundsShrinkWithZoom?: boolean;
  /** Optional: the tight box `paint` covers, stroke as drawn, in `bounds`'
   *  frame; what `drawnBoundsOf` puts the selection chrome on. Not
   *  conservative, unlike `bounds`. Absent or `null` is the pose box. */
  drawnBounds?(node: Node<TData, string, TPose>, pose: TPose, ctx?: NodeInkCtx): Bounds | null;
  /** Optional: where the silhouette can reach past the pose box, as a text node's lines do when they run
   *  out of it: a box no smaller than the silhouette, in its frame, or `null` where the pose box holds it.
   *  Picking asks it of every node of the kind a query misses, and its index boxes the node by it, so it
   *  must cost no layout; the silhouette is then asked only where this box is met. `ctx.scale` is the
   *  view scale, as for `silhouette`. Absent, a pick takes the silhouette's own box; declare it where the silhouette
   *  is costly to build, or as `() => null` where the pose box always holds it. */
  overflowBounds?(node: Node<TData, string, TPose>, pose: TPose, ctx?: NodeSilhouetteCtx): Bounds | null;
  /** A conservative silhouette bound that holds at every view scale. `world` is an already framed world box.
   *  `screenPx` is extra screen-pixel reach beyond the union of that box and the pose's. Omit either part when
   *  it adds no reach. Return `null` when there is no such bound. A painter with a varying silhouette that may
   *  overflow is always a pick candidate unless it supplies this bound. */
  indexOverflowBounds?(
    node: Node<TData, string, TPose>, pose: TPose, ctx?: Omit<NodeSilhouetteCtx, 'scale'>,
  ): { world?: Bounds; screenPx?: number } | null;
  /** Snap to the node's pose box — its edges, corners and center — rather
   *  than its silhouette. For content whose silhouette is no drawn outline,
   *  as text's line boxes and an image's pixels are not. */
  snapsToBox?: boolean;
  /** `paint` draws the node's `data.label` itself, so the kit lays no label of its own over it. */
  drawsLabel?: boolean;
  /** Optional: the geometry the node is made of, where `silhouette` does not carry it — a text
   *  node's glyphs, where its silhouette is line boxes. Booleans, Create Outlines and Outline
   *  Stroke read it, through an adapter's `getOutline` (`sceneNodeOutline`). Absent, or `null`
   *  for a node with none: such a node is not converted to paths. */
  outline?(node: Node<TData, string, TPose>, pose: TPose, ctx?: NodeOutlineCtx): NodeOutline | null;
  /** Optional: the `data` fields this kind draws its content from — a text node's string, runs, style and
   *  box — which a path made from its `outline` does not draw, and so does not carry (`pieceData`). Paint
   *  (`fill`, `stroke`) is not content: the path wears it. */
  contentKeys?: readonly string[];
  /** Optional: a counter that moves whenever this kind's outlines change with no edit to the
   *  node, as a text node's do when a face lands or a layout engine registers. Only ever grows.
   *  The silhouette memo, the snap index and every derivation reading this kind's geometry are
   *  checked against it. Derivation checks sum registered outside generations.
   *  Absent for a kind whose geometry follows from the node alone. */
  geometryGeneration?(): number;
  /** Optional: a value `silhouette` depends on beyond the node, its pose and
   *  `geometryGeneration` — the view scale, for a kind sized in screen pixels. The memoized
   *  silhouette is built again when it changes. If it can overflow, see `indexOverflowBounds`. */
  silhouetteKey?(node: Node<TData, string, TPose>, ctx?: NodeSilhouetteCtx): number;
  /** Optional: the node as the rigid pieces a path effect lays one by one along a path — a text
   *  node's grapheme clusters — each in its own frame. `[]` while what they need is loading. */
  effectItems?(node: Node<TData, string, TPose>, pose: TPose): readonly EffectItem[];
  /** Optional: this kind's representations by on-screen size, coarse to fine. The render walk picks
   *  one per node each frame, with hysteresis, and hands it to `paint` as `ctx.rung`; see `Ladder`.
   *  Absent, the node always draws `paint` in full. */
  ladder?: Ladder<TData, TPose>;
}

/** How a painter inks its silhouette. See {@link NodeShapeEntry.ink}.
 *
 *  Reach is per-side because `align` decides which side the ribbon lands on:
 *  a centered stroke straddles the outline, `'inner'` puts nothing outside it,
 *  `'outer'` nothing inside. Unfilled ink with no reach on any side paints
 *  nothing, and is never picked, whatever the tolerance. */
export interface NodeInk {
  /** True when the silhouette's interior is painted, and so grabbable. */
  filled: boolean;
  /** True where `filled` only keeps the interior grabbable and nothing paints
   *  it, so what lies behind shows through: a selection outline follows the
   *  stroke's inner edge too, and covers nothing there. */
  hollow?: boolean;
  /** How far the ink reaches outside the outline. World units, independent of
   *  the view: a reach measured on screen goes in `outsetPx`. Pick indexes box
   *  nodes once for every zoom, so an `outset` that changes with `scale` goes
   *  unpicked. */
  outset: number;
  /** How far it reaches inside. */
  inset: number;
  /** Reach past `outset` measured on screen, in pixels — a `{ px }` stroke's,
   *  which the renderer holds exact in every direction, so no one world
   *  distance stands for it under non-uniform zoom. */
  outsetPx?: number;
  /** Reach past `inset`, likewise. */
  insetPx?: number;
  /** The stroke drawn along the silhouette, resolved, when it has one: its
   *  ribbon is the region the ink covers, and its trim the only stretch of the
   *  outline grabbable by it. Absent for a painter whose stroke follows
   *  something else, such as text's glyphs. */
  stroke?: Stroke;
}

/** Per-call context for {@link NodeShapeEntry.silhouette}. */
export interface NodeSilhouetteCtx {
  /** The node's derived path, resolved by the caller — a painter has no scene
   *  handle and deriving needs the dependencies' poses. Same convention as
   *  {@link NodePaintCtx.derivedPath}: absent for a node that derives from
   *  nothing, `null` when it derives but has nothing to draw. */
  derivedPath?: Path | null;
  /** As {@link NodePaintCtx.scale}: a text node's lines sized in `{ px }`
   *  are boxed where they are drawn at this scale. Absent is 1. */
  scale?: number;
  /** The painters the caller resolves through — the scene's, `nodeShapesOf(scene)` — for a
   *  painter that asks after another node's shape. Absent, `defaultNodeShapes`. */
  shapes?: NodeShapes;
}

/** Per-call context for {@link NodeShapeEntry.ink}. */
export interface NodeInkCtx {
  /** View scale, for resolving `{ px }` lengths, which `ink` reports in
   *  `outsetPx`/`insetPx`, never folded into `outset`. The mean of the two
   *  axes' under non-uniform zoom. */
  scale?: number;
  /** The smaller axis's scale, where it differs from `scale`. A box bounding
   *  a `{ px }` stroke reads its reach here, where a pixel is the most world. */
  leastScale?: number;
  /** The linear map from the frame `drawnBounds` answers in to screen pixels,
   *  `[a, b, c, d]` in `Affine` order: the view's scale times the pose's
   *  rotation and `transform`. With it, a `{ px }` length is measured the way
   *  the renderer builds it, exact in every direction; without, at `scale`. */
  screen?: readonly [number, number, number, number];
  /** The path the node shows in place of its pose's, already where it is
   *  drawn: its box is measured from this, not from the placeholder pose. */
  derivedPath?: Path | null;
  /** As {@link NodePaintCtx.inherited}: a stroke or fill the node inherits
   *  inks it as its own does. */
  inherited?: InheritedPaint;
  /** The painters the caller resolves through — the scene's, `nodeShapesOf(scene)` — for a
   *  painter that asks after another node's shape. Absent, `defaultNodeShapes`. */
  shapes?: NodeShapes;
}
