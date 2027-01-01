import { withoutImageReads } from '@weasel-js/renderer/internal';
/**
 * `renderSceneToPixels` — headless rasterization of a scene-space rect to raw RGBA pixels at an
 * explicit, per-axis scale. It drives the same WebGL2 pipeline (`WeaselRenderer` +
 * `buildSceneViewCommands`) as the on-screen view, so print, thumbnail, and export callers get
 * the same pixels the screen would produce at that scale.
 *
 * Environment contract:
 * - Density arrives exclusively via `scale`; this function never reads
 *   `window.devicePixelRatio`.
 * - Rounding: output width = max(1, round(sourceRect.width × |scale.x|)), height analogously.
 *   When round() lands below rect × scale, the rightmost/bottom sub-pixel band of scene content
 *   is cropped; when it rounds up, that band is padded (the `background` fill, or transparent).
 * - Context lifetime: a caller-supplied `gl` is caller-owned. It is never disposed here, and
 *   its drawing buffer must be at least width × height pixels (the render targets the
 *   bottom-left region). Auto-created canvases are discarded with the session.
 * - Context loss: throws — a lost context cannot produce pixels, and the silent-noop
 *   convention of the screen path would return all-zero bytes.
 * - Output: top-down row order, NON-premultiplied ("straight") RGBA. The GL framebuffer is
 *   premultiplied and bottom-up; readback flips and unpremultiplies.
 * - Determinism: same context + same inputs → same bytes. Cross-driver / cross-machine byte
 *   equality is NOT guaranteed; do not build golden-image tests on committed bytes.
 * - Image quality: image textures upload with mipmaps so minified bitmaps don't moiré, and
 *   curve tessellation runs at an output-scale tolerance (`flattenTolerancePx`, default 0.25
 *   output px).
 */
import { getOwn } from '@weasel-js/registry';
import { getProgramSource, paintDrawKindRegistry, readWebGlRgba, WeaselRenderer } from '@weasel-js/renderer';
import { registerShaders } from '../backend/registerShaders';
import { mat3, viewToMat3 } from '@weasel-js/geom';
import type { DrawCommand, IdBuffer } from '@weasel-js/renderer';
import type { GlMat3 } from '@weasel-js/geom';
import type { View } from '../../core/viewport/view';
import type { Node } from 'core/scene/types';
import { buildSceneViewCommands, type SceneViewCull, type SceneViewDrawOne } from '../sceneView/sceneViewRender';
import { defaultDrawOne, paintBoundsFor } from '../nodeDraw/defaultDrawOne';
import { straightTopDown } from './rasterReadback';
import { annotationLayerIds } from 'core/scene/layers/annotation';
import { sceneLayerKey } from '../sceneView/sceneLayerPaint';
import { layerNameClaims } from 'core/layers/layerGroup';
import { isLost, rasterTarget } from './rasterTarget';
import { checkPixelRenderRect, pixelRenderSize } from './pixelRenderRect';

export { warmRender, type WarmRenderOptions } from './warmRender';
export type {
  HeadlessCanvasLike, PixelRenderPlan, RasterImage, RasterSessionOptions, RasterWindow, RenderSceneToPixelsArgs,
} from './renderSceneToPixelsTypes';
import type {
  PixelRenderPlan, RasterImage, RasterSessionOptions, RasterWindow, RenderSceneToPixelsArgs,
} from './renderSceneToPixelsTypes';

/** Pure planning half of `renderSceneToPixels`: output dimensions, the
 *  anisotropic `View`, and the full command list (background + view-wrapped
 *  scene), without the scene commands that cannot reach `sourceRect`. Exported for tests and for callers targeting their own renderer. */
export function planPixelRender<TData, TLayer extends string, TPose>(
  args: Omit<RenderSceneToPixelsArgs<TData, TLayer, TPose>, 'gl' | 'createCanvas' | 'flattenTolerancePx'>,
): PixelRenderPlan {
  const { sourceRect, scale } = args;
  checkPixelRenderRect(sourceRect, scale);
  const { width, height } = pixelRenderSize(sourceRect, scale);
  const view: View = {
    x: scale.x < 0 ? sourceRect.x + sourceRect.width : sourceRect.x,
    y: scale.y < 0 ? sourceRect.y + sourceRect.height : sourceRect.y,
    scale: { x: scale.x, y: scale.y },
  };

  const resolveImage = args.resolveImage as ((n: Node<unknown, string, unknown>) => ImageBitmap | undefined) | undefined;
  const drawOne: SceneViewDrawOne<TData, TLayer, TPose> =
    args.drawOne ?? ((node, pose, view, ctx) => defaultDrawOne(node, pose, view, { ...ctx, resolveImage }));

  const commands: DrawCommand[] = [];
  if (args.background !== undefined) {
    // Screen-space (pre-view) fill so rounding can never leave uncovered
    // edge pixels.
    commands.push({
      kind: 'path',
      path: { kind: 'rect', x: 0, y: 0, width, height },
      fill: { paint: { kind: 'solid', color: args.background } },
    });
  }
  // The walk sees CSS pixels, so a `{ px }` length is `pixelRatio` output pixels, as on a canvas at that density.
  const ratio = pixelRatioOf(args);
  const css: View = ratio === 1 ? view : { ...view, scale: { x: view.scale.x / ratio, y: view.scale.y / ratio } };
  const scene = withoutImageReads(() => buildSceneViewCommands(
    args.scene, css, drawOne, undefined, args.alphaFor, drawnLayers(args), args, regionCull(args, width, height, ratio), ratio, args.camera ?? null,
  ));
  commands.push(...cutToRect(
    ratio === 1 ? scene : [{ kind: 'group' as const, transform: mat3.scaled(mat3.identity(), ratio, ratio), children: scene }],
    sourceRect, scale, width, height,
  ));
  if (args.overlay) commands.push(...args.overlay);
  const screen = args.screen ?? (ratio === 1 ? undefined : mat3.scaled(mat3.identity(), ratio, ratio));
  return { width, height, view, commands, ...(screen ? { screen } : {}) };
}

/** Clip nesting the renderer draws at most. */
const MAX_CLIPS = 7;

const clipNesting = (cmds: readonly DrawCommand[]): number => cmds.reduce(
  (most, c) => (c.kind === 'group' ? Math.max(most, (c.clip ? 1 : 0) + clipNesting(c.children)) : most), 0);

/** `cmds`, in output pixels, clipped to the source rect where a side of it rounded up. The rect's own size, not
 *  the output's: a PDF page draws the plan past a side that rounded down. A scene already clipping as deep as the renderer goes is left whole, since one more clip would throw. */
function cutToRect(
  cmds: DrawCommand[], rect: { width: number; height: number }, scale: { x: number; y: number }, width: number, height: number,
): DrawCommand[] {
  const w = rect.width * Math.abs(scale.x), h = rect.height * Math.abs(scale.y);
  const SLACK = 1e-6;
  if (width - w <= SLACK && height - h <= SLACK) return cmds;
  if (clipNesting(cmds) >= MAX_CLIPS) return cmds;
  return [{ kind: 'group', clip: { kind: 'rect', x: 0, y: 0, width: w, height: h }, children: cmds }];
}

/** The cull to the source rect, in CSS pixels. The output is whole pixels and the rect need not be, and a PDF page
 *  draws the plan at the rect's own size, so it is to the larger of the two. */
function regionCull<TData, TLayer extends string, TPose>(
  args: Pick<RenderSceneToPixelsArgs<TData, TLayer, TPose>, 'sourceRect' | 'scale' | 'drawOne' | 'paintBounds'>,
  width: number, height: number, ratio: number,
): SceneViewCull<TData, TLayer, TPose> {
  return {
    width: Math.max(width, args.sourceRect.width * Math.abs(args.scale.x)) / ratio,
    height: Math.max(height, args.sourceRect.height * Math.abs(args.scale.y)) / ratio,
    dpr: ratio,
    paintBounds: args.paintBounds ?? paintBoundsFor<TData, TLayer, TPose>(args.drawOne ?? defaultDrawOne),
    once: true,
  };
}

function pixelRatioOf(args: { pixelRatio?: number }): number {
  const ratio = args.pixelRatio ?? 1;
  if (!(ratio > 0 && Number.isFinite(ratio))) {
    throw new RangeError(`renderSceneToPixels: pixelRatio must be a positive finite number, got ${ratio}`);
  }
  return ratio;
}

/** The scene layers a headless render leaves out: annotation layers unless
 *  `annotations` asks for them, and those `layers` does not name. */
function drawnLayers(
  args: Pick<RenderSceneToPixelsArgs<unknown, string, unknown>, 'scene' | 'annotations' | 'layers'>,
): { layerVisibility: Record<string, boolean> } | undefined {
  const names = args.layers;
  if (args.annotations && !names) return undefined;
  const keys = args.scene.layers.map((l) => sceneLayerKey(l.id));
  for (const name of names ?? []) {
    if (!keys.some((key) => layerNameClaims(name, key))) {
      throw new Error(
        `renderSceneToPixels: layers names "${name}", which matches none of the scene's layers `
        + `(${keys.join(', ')})`,
      );
    }
  }
  const hidden = args.annotations ? new Set<string>() : annotationLayerIds(args.scene.layers);
  return {
    layerVisibility: Object.fromEntries(args.scene.layers.map((l) => {
      const key = sceneLayerKey(l.id);
      return [key, !hidden.has(l.id) && (!names || names.some((name) => layerNameClaims(name, key)))];
    })),
  };
}

/** One render through a {@link RasterSession}: everything
 *  `renderSceneToPixels` takes except where to draw. */
export type RasterRenderArgs<TData, TLayer extends string, TPose> =
  Omit<RenderSceneToPixelsArgs<TData, TLayer, TPose>, 'gl' | 'createCanvas'>;

/** One renderer and its GPU caches, kept across any number of headless
 *  renders. Scenes, source rects and scales may differ per render. */
export interface RasterSession {
  /** Same contract as `renderSceneToPixels`. Throws once disposed. */
  render<TData, TLayer extends string, TPose>(args: RasterRenderArgs<TData, TLayer, TPose>): RasterImage;
  /** The same render's ids instead of its pixels: for each output pixel, the
   *  `pickId` of what painted it last (`WeaselRenderer.renderIds`), which
   *  `scenePickIds(args.scene).idOfPickId` names; `idMask` makes a coverage mask
   *  of them. A fragment claims its pixel at `minAlpha` or more, default
   *  1/255. Throws once disposed. */
  renderIds<TData, TLayer extends string, TPose>(
    args: RasterRenderArgs<TData, TLayer, TPose>, options?: { minAlpha?: number },
  ): IdBuffer;
  /** Draw a plan `planPixelRender` made, as `render` draws the plan it makes: for a caller that
   *  read the scene at one moment and draws later. Throws once disposed. */
  renderPlan(plan: PixelRenderPlan, options?: { screen?: GlMat3; flattenTolerancePx?: number }): RasterImage;
  /**
   * Draw `commands` with no scene in between, into a `width × height` raster
   * whose pixels they are already placed in: a frame the caller built itself,
   * such as a stack of layers sampled at one point. `screen` is where
   * `'screen'`-unit paint is measured, as on `render`, and `view` (world →
   * raster pixels) where `'world'`-unit paint is; without it that paint is
   * measured in screen space. Given `window`, the raster is that part of a
   * larger frame instead, pixel for pixel: the commands and `view` are in the
   * frame's CSS pixels, and a custom shader or an effect draws as it does in
   * the whole. Throws once disposed.
   */
  renderCommands(
    commands: DrawCommand[],
    size: { width: number; height: number },
    options?: { screen?: GlMat3; view?: GlMat3; flattenTolerancePx?: number; window?: RasterWindow },
  ): RasterImage;
  /**
   * The largest render the session's context can draw, asked for a frame of
   * `width × height`: the drawing buffer the context gives at that size. It is
   * the size asked for where that fits, and smaller on a side the context caps
   * (its largest drawing buffer, or an area it will not allocate), or the
   * caller's `gl` buffer as it is. A render within both sides fits; past
   * either, `render` and the rest throw, and a caller wanting the whole frame
   * draws it in parts no larger than this, through `renderCommands`' `window`.
   * Throws once disposed, or where there is no WebGL2 context.
   */
  bufferSize(width: number, height: number): { width: number; height: number };
  /** Free every GL resource the session created — programs, geometry, and
   *  the texture and mesh caches — and drop its own canvas. A caller-owned
   *  context stays open. Idempotent. */
  dispose(): void;
}

/**
 * Open a raster session: one `WeaselRenderer` that many headless renders
 * share, for a consumer producing thumbnails or pages in bulk. Programs
 * compile once, and a bitmap or recurring mesh uploads once, rather than per
 * render. `renderSceneToPixels` is a session opened for one render.
 *
 * The renderer is created on the first render, so opening a session costs
 * nothing and fails nothing. Each render draws into the bottom-left
 * `width × height` of the buffer and reads that region back.
 */
export function createRasterSession(options: RasterSessionOptions = {}): RasterSession {
  if (options.gl && options.createCanvas) {
    throw new Error('raster session: `gl` and `createCanvas` are mutually exclusive');
  }
  const target = rasterTarget(options);
  const report = options.report;
  const onProgramUnavailable = report && ((id: string, paintKind?: string) => {
    const source = paintKind === undefined ? getProgramSource(id) : getOwn(paintDrawKindRegistry.get(paintKind)?.programs, id);
    const name = paintKind === undefined ? `"${id}"` : `"${id}" of paint kind "${paintKind}"`;
    report({
      kind: 'shader', subject: id,
      message: source?.glsl
        ? `the shader program ${name} failed to compile; what it draws is left out`
        : `the shader program ${name} has no GLSL source; what it draws is left out`,
    });
  });
  let renderer: WeaselRenderer | null = null;
  let disposed = false;

  /** The context and renderer, sized for a `width × height` render. */
  function sized(
    call: string, width: number, height: number, flattenTolerancePx: number | undefined,
  ): { ctx: WebGL2RenderingContext; renderer: WeaselRenderer } {
    if (disposed) throw new Error(`raster session: ${call}() on a disposed session`);
    const ctx = target.sized(width, height);
    const flattenTolerance = flattenTolerancePx !== undefined ? { px: flattenTolerancePx } : options.flattenTolerance ?? { px: 0.25 };
    if (!renderer) {
      renderer = new WeaselRenderer({
        gl: ctx,
        width,
        height,
        dpr: 1,
        imageMinification: options.imageMinification ?? 'mipmap',
        flattenTolerance,
        // Dynamic canvas-SDF glyphs must all bake inline — this path is
        // synchronous with no notify-and-redraw, and print must be complete.
        bakeBudget: Infinity,
        // Print has no reason to sample a distance field for a glyph it can evaluate exactly.
        textOutlineMinScreenSize: 0,
      });
      registerShaders(renderer, options.shaders);
    } else {
      renderer.setTarget(null);
      renderer.resize({ width, height, dpr: 1 });
      renderer.setFlattenTolerance(flattenTolerance);
    }
    return { ctx, renderer };
  }

  /** The plan for `args`, and the context and renderer sized for it. */
  function prepare<TData, TLayer extends string, TPose>(
    call: string, args: RasterRenderArgs<TData, TLayer, TPose>,
  ): { plan: PixelRenderPlan; ctx: WebGL2RenderingContext; renderer: WeaselRenderer } {
    if (disposed) throw new Error(`raster session: ${call}() on a disposed session`);
    const plan = planPixelRender(args);
    return { plan, ...sized(call, plan.width, plan.height, args.flattenTolerancePx) };
  }

  /** Draw a frame already sized for, and read its `width × height` back. */
  function drawAndRead(
    call: string, ctx: WebGL2RenderingContext, draw: () => void, width: number, height: number,
  ): RasterImage {
    draw();
    if (isLost(ctx)) {
      throw new Error(`raster session: the WebGL2 context was lost during ${call}`);
    }
    const raw = new Uint8Array(width * height * 4);
    readWebGlRgba(ctx, { x: 0, y: 0, width, height }, raw);
    return { width, height, data: straightTopDown(raw, width, height) };
  }

  return {
    render(args) {
      const { plan, ctx, renderer: r } = prepare('render', args);
      const draw = () => r.render(plan.commands, viewToMat3(plan.view), { screen: plan.screen, onProgramUnavailable });
      return drawAndRead('render', ctx, draw, plan.width, plan.height);
    },
    renderPlan(plan, { screen, flattenTolerancePx } = {}) {
      const { ctx, renderer: r } = sized('renderPlan', plan.width, plan.height, flattenTolerancePx);
      return drawAndRead('renderPlan', ctx, () => r.render(plan.commands, viewToMat3(plan.view), { screen: screen ?? plan.screen, onProgramUnavailable }), plan.width, plan.height);
    },
    renderCommands(commands, { width, height }, options = {}) {
      const { ctx, renderer: r } = sized('renderCommands', width, height, options.flattenTolerancePx);
      if (options.window) {
        const { x, y, dims } = options.window;
        // The frame's clear stops at its own edges, and the buffer keeps the last render past them.
        if (x < 0 || y < 0 || x + width > Math.floor(dims.width * dims.dpr) || y + height > Math.floor(dims.height * dims.dpr)) r.render([]);
        r.resize(dims);
        // The frame hangs off the buffer's edges, its window over the bottom-left corner the read takes.
        r.setTarget({ origin: { x: -x / dims.dpr, y: (ctx.drawingBufferHeight - height - y) / dims.dpr } });
      }
      return drawAndRead('renderCommands', ctx, () => r.render(commands, options.view, { screen: options.screen, onProgramUnavailable }), width, height);
    },
    bufferSize(width, height) {
      if (disposed) throw new Error('raster session: bufferSize() on a disposed session');
      return target.capacity(width, height);
    },
    renderIds(args, options) {
      const { plan, ctx, renderer: r } = prepare('renderIds', args);
      const ids = r.renderIds(plan.commands, viewToMat3(plan.view), { screen: plan.screen, minAlpha: options?.minAlpha });
      if (isLost(ctx)) {
        throw new Error('raster session: the WebGL2 context was lost during renderIds');
      }
      return ids;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      renderer?.dispose();
      renderer = null;
      target.drop();
    },
  };
}

/**
 * Render part of a scene to raw pixels, with no canvas mounted and no React
 * involved — for export, thumbnails, print, and pixel-diff tests.
 *
 * Output size follows from the source rect and the requested scale, so
 * rendering the same region at a higher scale is a real resolution increase
 * rather than an upscale: curves are re-flattened and glyphs re-rasterized for
 * the output resolution.
 *
 * Synchronous, so nothing lands mid-render: a paint kind loaded on demand
 * (`mesh-gradient`, or one declared with `registerPaintKindLoader`) that has
 * not loaded yet draws nothing, and neither does text set in a font atlas
 * still fetching — one registered `{ lazy: true }` is not fetched until text
 * first asks for it. `await warmRender({ render: args })` first.
 *
 * Each call opens a {@link RasterSession} and disposes it before returning.
 * Rendering many scenes, open one with `createRasterSession` instead.
 */
export function renderSceneToPixels<TData, TLayer extends string, TPose>(
  args: RenderSceneToPixelsArgs<TData, TLayer, TPose>,
): RasterImage {
  const { gl, createCanvas, ...renderArgs } = args;
  const session = createRasterSession({ gl, createCanvas });
  try {
    return session.render(renderArgs);
  } finally {
    session.dispose();
  }
}
