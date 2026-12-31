/** The types `renderSceneToPixels` and its siblings take and answer. */
import type { RenderDiagnosticSink } from './renderDiagnostics';
import type { GlMat3, Rect } from '@weasel-js/geom';
import type { DrawCommand, FlattenTolerance, ImageMinification, ShaderProgramHandle } from '@weasel-js/renderer';
import type { PaintOverrides } from '../nodeDraw/paintOverrides';
import type { View } from '../../core/viewport/view';
import type { Node, Scene } from 'core/scene/types';
import type { SceneViewDrawOne } from '../sceneView/sceneViewRender';
import type { PaintBoundsFn } from '../nodeDraw/paintCull';

/** Plain RGBA raster — structurally `ImageData`-compatible ({ width, height,
 *  data }), deliberately free of printer/dpi/physical-unit concepts. */
export interface RasterImage {
  width: number;
  height: number;
  /** Top-down, straight (non-premultiplied) RGBA, 4 bytes per pixel. */
  data: Uint8ClampedArray;
}

/** Minimal canvas contract for `createCanvas` injection: `OffscreenCanvas`,
 *  an HTML canvas, or a test fake. */
export interface HeadlessCanvasLike {
  width: number;
  height: number;
  getContext(contextId: 'webgl2', options?: WebGLContextAttributes): unknown;
}

/** What to render, at what resolution, and with which quality settings. Pass
 *  the on-screen canvas's animated paint, typically an animator, so an export
 *  shows the frame on screen. */
export interface RenderSceneToPixelsArgs<TData, TLayer extends string, TPose> extends PaintOverrides {
  scene: Scene<TData, TLayer, TPose>;
  /** Scene-space rect to render (origin + size in scene units). Output pixel
   *  dimensions follow from rect × scale (round, min 1 — see module doc). */
  sourceRect: Rect;
  /** Output pixels per scene unit, per axis. Anisotropic values supported. A
   *  negative axis is flipped: the output is sized from its magnitude, and the
   *  rect's far edge on that axis lands on the output's top or left. */
  scale: { x: number; y: number };
  /** The camera a parallax layer is placed from, for a capture of what that camera shows: each
   *  plane lands where the camera draws it, and `scale` changes only the resolution. Default
   *  none: the render is a region of the document, and every layer, a parallax plane included,
   *  draws at its document pose. */
  camera?: View;
  /** Per-node draw callback. Default: `defaultDrawOne` with `resolveImage`
   *  merged into the `NodePaintCtx` the scene walk supplies. Custom `drawOne`
   *  callers that still want resolver injection should call
   *  `defaultDrawOne(node, pose, view, { ...ctx, resolveImage })` themselves —
   *  dropping the walk's `ctx` drops derived geometry with it. */
  drawOne?: SceneViewDrawOne<TData, TLayer, TPose>;
  /** Where `drawOne`'s output for a node can reach, as on the scene slot: a node it places outside
   *  `sourceRect` is not painted. Defaults to `defaultPaintBounds` with no `drawOne`, or
   *  `defaultDrawOne`. Omit it with any other `drawOne` and every node is painted, then what cannot
   *  reach `sourceRect` is dropped. */
  paintBounds?: PaintBoundsFn<Node<TData, TLayer, TPose>, TPose>;
  /** Bitmap resolver for image nodes — lets consumers reuse their own decode
   *  caches. `undefined` results paint the deterministic grey placeholder
   *  outline (see `NodePaintCtx.resolveImage`). */
  resolveImage?: (node: Node<TData, TLayer, TPose>) => ImageBitmap | undefined;
  /** Per-id alpha multiplier, mirroring `<SceneCanvas>`'s scene-slot
   *  `alphaFor`. Pass the same function the on-screen canvas uses so an
   *  export matches what the user is looking at. Defaults to `() => 1`. */
  alphaFor?: (id: string) => number;
  /** Background fill (any CSS color accepted by the renderer). Default:
   *  fully transparent. Passing a color is always valid. */
  background?: string;
  /** Caller-owned WebGL2 context to render with. Mutually exclusive with
   *  `createCanvas`. Never disposed by this call. */
  gl?: WebGL2RenderingContext;
  /** Factory for the canvas this call draws on (DOM canvas, OffscreenCanvas, or test
   *  fake). The call owns what it returns and loses its WebGL2 context before
   *  returning; to keep a context, pass `gl`. Mutually exclusive with `gl`. Default: `OffscreenCanvas` when
   *  available, else `document.createElement('canvas')`. */
  createCanvas?: (widthPx: number, heightPx: number) => HeadlessCanvasLike;
  /** Max curve-flattening error in OUTPUT pixels. Default 0.25. Measured
   *  along each path's most stretched axis. */
  flattenTolerancePx?: number;
  /** Commands drawn over the scene in output-pixel space — origin at the
   *  output's top-left, one unit per output pixel. Annotations, watermarks,
   *  and `renderDebugSnapshot`'s overlay ride here. */
  overlay?: readonly DrawCommand[];
  /** Which scene layers to draw, named as a `LayerGroup` names its members:
   *  `'scene:<layerId>'` for one, `'scene'` for all of them. Default: every
   *  layer. A name matching none of the scene's layers throws. Annotation
   *  layers stay out unless `annotations` is also set. */
  layers?: readonly string[];
  /** Draw the scene's annotation layers (`isAnnotationLayer`). Default
   *  `false`: a raster is an export, which leaves them out as the SVG export
   *  does. Pass `true` to reproduce the canvas as it looked. */
  annotations?: boolean;
  /** Screen space → output pixels, which `'screen'`-unit paint is measured in. Default: output pixels. A
   *  raster standing in for part of a larger surface, such as an export's page, names the whole here. */
  screen?: GlMat3;
  /** Output pixels per CSS pixel: a `{ px }` length is this many output pixels, and `'screen'` units
   *  (unless `screen` is given) are CSS pixels, as on a canvas painting at this density. `scale` stays
   *  output pixels per scene unit. Default 1. */
  pixelRatio?: number;
}

/** The result of planning a headless render: how big the output is, the view
 *  that maps the source rect onto it, and the commands to draw. */
export interface PixelRenderPlan {
  width: number;
  height: number;
  view: View;
  commands: DrawCommand[];
  /** Screen space → output pixels: the `screen` it was planned with, else what a `pixelRatio` other than 1 makes it. */
  screen?: GlMat3;
}

/** The part of a larger frame a raster shows. */
export interface RasterWindow {
  /** The raster's top-left, in device pixels from the frame's own. It may lie outside the frame. */
  x: number;
  y: number;
  /** The frame's CSS size, and its device pixels to the CSS pixel. */
  dims: { width: number; height: number; dpr: number };
}

/** Where a `RasterSession` draws. Pass `gl` or `createCanvas`, or
 *  neither for the default canvas source. */
export interface RasterSessionOptions {
  /** Reports shader programs requested during rendering that could not be drawn. */
  report?: RenderDiagnosticSink;
  /** Caller-owned WebGL2 context. The session never disposes it. Its drawing
   *  buffer must be at least as large as every render the session does. */
  gl?: WebGL2RenderingContext;
  /** Canvas factory, called once, at the size of the first render. The
   *  session grows the canvas when a later render needs more room, and shrinks
   *  it only when the context cannot allocate the widest and tallest renders so
   *  far as one buffer. The session owns the canvas and loses its WebGL2 context on
   *  `dispose`; to keep a context, pass `gl`. Default: `OffscreenCanvas` when available, else a detached
   *  DOM canvas. */
  createCanvas?: (widthPx: number, heightPx: number) => HeadlessCanvasLike;
  /** Custom programs the session's renderer draws with, registered when it is made: a handle from `registerProgram`. A
   *  command naming a program not registered here draws as it would on a canvas that never registered it. */
  shaders?: readonly ShaderProgramHandle[];
  /** How a minified image is filtered (`WeaselRendererOptions.imageMinification`). Default `'mipmap'`, so a bitmap
   *  shrunk for a thumbnail does not moiré; a sample of a canvas passes the canvas's, to read what it painted. */
  imageMinification?: ImageMinification;
  /** Curve flatness for a render that names no `flattenTolerancePx` of its own (`WeaselRendererOptions.flattenTolerance`).
   *  Default `{ px: 0.25 }`; a sample of a canvas passes the canvas's. */
  flattenTolerance?: FlattenTolerance;
}
