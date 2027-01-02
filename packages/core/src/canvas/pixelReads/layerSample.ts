/**
 * The exact color at a screen point: a stack of render layers drawn again,
 * offscreen, into the few device pixels around the point, at the view and
 * pixel ratio the canvas paints them at. Nothing the canvas draws over those
 * layers — selection handles, guides, a loupe's own window — is in it.
 */
import { mat3, viewToMat3, type GlMat3 } from '@weasel-js/geom';
import { opaqueHexOfBytes } from '@weasel-js/paint';
import { cullDrawCommands, type DrawCommand } from '@weasel-js/renderer';
import { drawLayers, drawOneLayer, type LayerDims, type LayerGroup, type RenderLayer } from 'core/layers/render';
import { layerNameClaims } from 'core/layers/layerGroup';
import type { View } from 'core/viewport/view';
import type { RasterWindow } from '../headless/renderSceneToPixelsTypes';
import { createRasterSession, type RasterSession, type RasterSessionOptions } from '../headless/renderSceneToPixels';

/** Device pixels on a side of the region a sample draws; the color is its middle one. */
const SPAN = 3;

/** What to sample: the layers, how the canvas draws them, and where. */
export interface LayerSampleArgs {
  /** The layers to draw, bottom first, as the canvas stacks them. */
  layers: readonly RenderLayer<unknown>[];
  /** What the canvas hands its layers as `data`. */
  data?: unknown;
  layerGroups?: readonly LayerGroup[] | undefined;
  /** The view the canvas draws them through. */
  view: View;
  /** The canvas's CSS size and its device pixels to the CSS pixel. */
  dims: LayerDims;
  /** The point, CSS px from the canvas's top-left. */
  point: { x: number; y: number };
}

/** The frame a sample draws: the canvas's own, of which only a few pixels are rasterized. */
export interface LayerSamplePlan {
  /** What can reach the raster, in the canvas's CSS pixels. */
  commands: DrawCommand[];
  width: number;
  height: number;
  /** The raster's place in the canvas's frame. */
  window: RasterWindow;
  /** World → the canvas's CSS pixels. */
  view: GlMat3;
  /** The raster pixel holding the point. */
  center: { x: number; y: number };
}

/**
 * The few pixels around `point` of the frame that draws `layers`, the device
 * pixel under it in the middle. `null` for a point off the canvas, or not a
 * number.
 */
export function planLayerSample(args: LayerSampleArgs): LayerSamplePlan | null {
  const { layers, data, view, dims, layerGroups } = args;
  return planCommandSample(() => {
    if (!layerGroups?.length) return layers.flatMap((layer) => drawOneLayer(layer, data, view, dims));
    const groups = layerGroups.flatMap((group) => {
      const members = group.layers.filter((name) => layers.some((layer) => layerNameClaims(name, layer.id)));
      return members.length ? [{ ...group, layers: members }] : [];
    });
    return drawLayers([...layers], data, {}, undefined, view, dims, undefined, undefined, groups, undefined, false);
  }, args);
}

/** {@link planLayerSample} of a frame's commands, in canvas CSS px. `build` is not called for a point off the canvas.
 *  Give the plan to {@link LayerSampler.rgbaOf}. */
export function planCommandSample(
  build: () => DrawCommand[], at: Pick<LayerSampleArgs, 'view' | 'dims' | 'point'>,
): LayerSamplePlan | null {
  const { view, dims, point } = at;
  const { dpr } = dims;
  if (!(point.x >= 0 && point.y >= 0 && point.x < dims.width && point.y < dims.height)) return null;
  const width = Math.round(dims.width * dpr);
  const height = Math.round(dims.height * dpr);
  if (width < 1 || height < 1) return null;
  const density = { x: width / dims.width, y: height / dims.height };
  const half = Math.floor(SPAN / 2);
  const x = Math.min(Math.floor(point.x * density.x), width - 1) - half;
  const y = Math.min(Math.floor(point.y * density.y), height - 1) - half;
  const region = { x: x / density.x, y: y / density.y, width: SPAN / density.x, height: SPAN / density.y };
  return {
    commands: cullDrawCommands(build(), mat3.identity(), region, density),
    width: SPAN,
    height: SPAN,
    window: { x, y, dims: { width: dims.width, height: dims.height, dpr } },
    view: viewToMat3(view),
    center: { x: half, y: half },
  };
}

/** Samples a stack of layers exactly, through one offscreen renderer. */
export interface LayerSampler {
  /** Straight RGBA at the point, or `null` off the canvas or where no WebGL2
   *  context can be had (jsdom). */
  rgba(args: LayerSampleArgs): Uint8ClampedArray | null;
  /** {@link rgba} of a frame already planned. */
  rgbaOf(plan: LayerSamplePlan | null): Uint8ClampedArray | null;
  /** {@link rgba} as `#rrggbb`; `null` too where nothing is drawn. */
  sample(args: LayerSampleArgs): string | null;
  /** Free the renderer. Idempotent; a later sample opens another. */
  dispose(): void;
}

/**
 * A {@link LayerSampler}. It renders through a {@link RasterSession} opened on
 * the first sample and kept until `dispose`, so a pointer moving over the
 * canvas compiles nothing after its first sample.
 */
export function createLayerSampler(options: RasterSessionOptions = {}): LayerSampler {
  let session: RasterSession | null = null;
  const rgbaOf = (plan: LayerSamplePlan | null): Uint8ClampedArray | null => {
    if (!plan) return null;
    session ??= createRasterSession(options);
    let image;
    try {
      image = session.renderCommands(plan.commands, plan, { window: plan.window, view: plan.view });
    } catch {
      // No WebGL2 here, or a context lost: there is nothing to read.
      session.dispose();
      session = null;
      return null;
    }
    const i = (plan.center.y * plan.width + plan.center.x) * 4;
    return image.data.slice(i, i + 4);
  };
  const rgba = (args: LayerSampleArgs) => rgbaOf(planLayerSample(args));
  return {
    rgba,
    rgbaOf,
    sample(args) {
      const px = rgba(args);
      return px ? opaqueHexOfBytes(px) : null;
    },
    dispose() {
      session?.dispose();
      session = null;
    },
  };
}
