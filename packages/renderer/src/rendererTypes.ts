import type { GlMat3, Rect } from '@weasel-js/geom';
import type { ImageMinification } from './cache/GLImageCache';
import type { FlattenTolerance } from './draw/flattenTolerance';
import type { WebGPUSurface } from './gpu/webgpu/openWebGPU';

/** A run of top-level commands, `[start, end)` by index, that
 *  {@link WeaselRenderer.lastFrameStats} accounts for separately — one render
 *  layer's commands, say. Spans are in order and do not overlap. */
export interface RenderSpan {
  id: string;
  start: number;
  end: number;
}

/** Per-frame options for {@link WeaselRenderer.render}. */
export interface RenderOptions {
  spans?: readonly RenderSpan[];
  /** Called for each requested program that the renderer cannot supply, `paintKind` naming the paint kind whose own
   *  `programs` declares it. */
  onProgramUnavailable?: (id: string, paintKind?: string) => void;
  /**
   * The frame's screen space → CSS pixels of the drawing surface. `'screen'`-unit
   * paint is measured in screen space, and so is `'world'`-unit paint without a
   * view. Unset, screen space is the surface's CSS pixels; a render whose
   * surface is only part of what it stands for — a tile, an export's raster —
   * names the whole here.
   */
  screen?: GlMat3;
}

/** Per-frame options for {@link WeaselRenderer.renderIds}. */
export interface RenderIdsOptions extends Pick<RenderOptions, 'screen'> {
  /** The part of the drawing to read ids for, in CSS pixels; it covers every
   *  device pixel it touches. Default all of it. Only commands that can reach
   *  it are drawn (`cullDrawCommands`), so a small rect is a cheap frame. */
  rect?: Rect;
  /** The least alpha, 0 to 1, a fragment claims its pixel with. Default
   *  `1 / 255`: every pixel painted visibly. For opaque paint at full group opacity, 0.5 approximates
   *  pixel-center coverage. Paint and group opacity also affect fragment alpha. A fragment of alpha 0 never claims. */
  minAlpha?: number;
  /** Groups whose `pickId` is in this set are left out of the frame, children
   *  and all, so a read shows what is beneath them. */
  exclude?: ReadonlySet<number>;
  /** Draw with the shader programs the last `render` drew with, rather than
   *  picking up a source re-registered (`replace: true`) or a WebGPU
   *  replacement that has passed its trial since: what reading back the ids of
   *  the frame on screen needs. A program never built is still compiled.
   *  Default `false`, drawing as `render` would now. */
  drawnPrograms?: boolean;
}

/** What an id frame read back: for each device pixel, the `pickId` of the
 *  last thing that carries one to paint it, 0 where nothing did. */
export interface IdBuffer {
  /** Device pixels per CSS pixel along each axis in the drawing that was read. */
  scaleX?: number;
  scaleY?: number;
  /** Where the buffer's top-left pixel sits, device pixels from the drawing's top-left. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Top-down rows, one id per device pixel. */
  data: Uint32Array;
}

/** What one span cost. A batched run is drawn when something closes it, so
 *  its draw call counts toward the span that closed it. */
export interface RenderSpanStats {
  id: string;
  drawCalls: number;
  ms: number;
}

/** What one `render()` cost. See {@link WeaselRenderer.lastFrameStats}. */
export interface RenderStats {
  drawCalls: number;
  ms: number;
  spans: RenderSpanStats[];
  /** What the frame did with groups carrying `retain`. */
  retained: RetainedStats;
}

/** How a frame's retained groups were drawn. See `GroupDrawCommand.retain`. */
export interface RetainedStats {
  /** Composited from pixels kept from an earlier frame. */
  composited: number;
  /** Drawn into their surface this frame, then composited. */
  redrawn: number;
  /** Drawn straight through, as if they carried no `retain`: over the budget,
   *  or somewhere a surface cannot stand in for them. */
  declined: number;
  /** GPU memory held for retained surfaces once the frame ended, scratch
   *  buffer included. */
  bytes: number;
}

/** The GPU API a renderer draws with. */
export type RendererBackend = 'webgl2' | 'webgpu';

/** What a {@link WeaselRenderer} can be built with, before
 *  {@link WeaselRendererOptions} requires a surface to draw on. */
export interface RendererSettings {
  /** A WebGPU device and the canvas to draw to, which builds the renderer on
   *  WebGPU at once; `requestRendererDevice` gives the page's shared device.
   *  Wins over `gl` and `canvas`. The renderer configures the canvas's
   *  context and sets its drawing buffer, as it does a WebGL canvas's. Only
   *  programs and effects with WGSL draw; one without is reported once. */
  gpu?: WebGPUSurface;
  /** A WebGL2 context to draw with. A context with an alpha channel requires
   *  `premultipliedAlpha: true`. With `canvas` too, that must be the
   *  context's own canvas, which the renderer then sizes; any other throws. */
  gl?: WebGL2RenderingContext;
  /** A canvas to open a stencil-backed WebGL2 context on, when `gl` is absent.
   *  The renderer sets its drawing buffer and never its CSS size. An `OffscreenCanvas` — one a
   *  worker was handed by `transferControlToOffscreen` — is sized the same way. */
  canvas?: HTMLCanvasElement | OffscreenCanvas;
  /** Drawing size in CSS pixels. */
  width: number;
  /** Drawing size in CSS pixels. */
  height: number;
  /** Device pixels per CSS pixel. A canvas the renderer sizes is drawn at less where this would take it past the
   *  largest size the device can draw: `WeaselRenderer.dpr` is the density it draws at. */
  dpr: number;
  /** MIN_FILTER strategy for image textures (`GLImageCache`). Default
   *  `'auto'`, which samples an image's mipmaps in each draw of the whole of it
   *  at half size or smaller, building them the first time one asks, and in no
   *  other draw, whatever has been drawn before. `'mipmap'` builds them for every
   *  image at upload and samples them in every whole draw, as the headless
   *  `renderSceneToPixels` path does;
   *  `'linear'` never does, and aliases an image drawn that small. Whatever the
   *  mode, draws of image subregions and `sprites` runs skip mipmaps, which
   *  would blend in the cells around the rect. */
  imageMinification?: ImageMinification;
  /** How far a flattened curve may stray: in world units, or `{ px }` in
   *  device pixels, which follows each path's transform so a zoom keeps
   *  curves smooth. Default `{ px: DEFAULT_FLATTEN_TOLERANCE_PX }`. */
  flattenTolerance?: FlattenTolerance;
  /** GPU memory, in bytes, that retained groups may hold between frames — see
   *  `GroupDrawCommand.retain`. A group that would take the total past it is
   *  drawn straight through instead, unless freeing the surfaces of groups
   *  already drawn straight through while they move makes room. Counts each surface, 4 bytes a device
   *  pixel. Not counted: the multisampled buffer surfaces are drawn in, a
   *  tile at a time, 8 bytes a sample at up to 1024x1024 plus a 4-byte copy,
   *  and the single-sampled one, 8 bytes a pixel, that a group drawn into an
   *  effect's buffer uses. Each is held across frames that redraw into it and
   *  freed after the first that does not, so GPU memory can reach the budget
   *  plus both, 44 MiB more at 4x.
   *  Default {@link DEFAULT_RETAIN_BUDGET}; 0 retains nothing. */
  retainBudget?: number;
  /** Per-render synchronous bake budget for dynamic canvas-SDF glyphs.
   *  Default DEFAULT_BAKE_BUDGET (16). The headless renderSceneToPixels
   *  path passes Infinity so print never defers a glyph. */
  bakeBudget?: number;
  /** On-screen glyph size, in CSS pixels, at or above which text renders from
   *  tessellated font outlines instead of a distance field — see
   *  `OUTLINE_MIN_SCREEN_PX`. Only faces registered with
   *  `registerFontOutlines` are affected; everything else keeps its SDF tier
   *  whatever this says. Pass `Infinity` to promote no text by size (a
   *  stroked run still draws from outlines, since no other tier strokes), or 0
   *  to use outlines wherever they exist (what the headless path does, since
   *  print has no reason to sample a field it could evaluate exactly). */
  textOutlineMinScreenSize?: number;
}

/** Construction options for {@link WeaselRenderer}: its settings, with at
 *  least one drawing surface. Pass `gpu` to draw with WebGPU, else `gl` or
 *  `canvas`; a WebGL context passed in must have a stencil buffer. */
export type WeaselRendererOptions = RendererSettings & (
  { gpu: WebGPUSurface }
  | { gl: WebGL2RenderingContext }
  | { canvas: HTMLCanvasElement | OffscreenCanvas }
);

/** Where a renderer draws inside a buffer it does not own.
 *
 *  The rect's SIZE is the renderer's own `width`/`height` — `resize()` owns
 *  that, and a second copy here could disagree with the one `DrawContext`
 *  reports to screen-space layers. */
export interface RenderTarget {
  /** Top-left of this renderer's output within the drawing buffer, in CSS
   *  pixels, with the origin at the buffer's top-left. GL's bottom-left origin
   *  is handled internally. */
  origin: { x: number; y: number };
  /** Clear colour and stencil within the rect before drawing. Default true.
   *  Pass false only when the caller clears the whole buffer itself on behalf
   *  of every co-tenant — a frame that clears neither inherits its neighbour's
   *  stencil bits, and even-odd fills then fill their holes. */
  clear?: boolean;
}

/** 384 MiB: at 1280x800 and dpr 2, 24 canvas-sized surfaces, or 15 with the
 *  margins a pan draws them with. With the 4x scratch buffer, a frame peaks at
 *  420 MiB, below the 451 MiB that 256 MiB and an untiled scratch buffer
 *  reached (`tests/perf/recorded/retain-tiles-2026-10-27/`). */
export const DEFAULT_RETAIN_BUDGET = 384 * 1024 * 1024;
