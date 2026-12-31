/**
 * A stack of render layers drawn offscreen into a raster of its own, at a
 * pixel ratio the caller picks rather than the screen's: the export path for
 * what a canvas or a viewport layer shows, at whatever density the file wants.
 */
import { viewToMat3, type GlMat3 } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { layerStackCommands, type LayerStack } from 'core/layers/layerStack';
import { createRasterSession, type RasterSession, type RasterSessionOptions } from '../headless/renderSceneToPixels';
import type { RasterImage, RasterWindow } from '../headless/renderSceneToPixelsTypes';

/** A {@link LayerStack} and the density to draw it at. */
export interface LayerRasterArgs<TData = unknown> extends LayerStack<TData> {
  /** Output pixels per CSS pixel, which the layers see as `dims.dpr`. Default 1. */
  pixelRatio?: number;
  /** Max curve-flattening error in output pixels. Default 0.25. */
  flattenTolerancePx?: number;
}

/** The frame a layer raster draws. */
export interface LayerRasterPlan {
  /** In the stack's CSS pixels. */
  commands: DrawCommand[];
  width: number;
  height: number;
  /** The stack's whole frame, at the raster's pixel ratio. */
  window: RasterWindow;
  /** World → the stack's CSS pixels. */
  view: GlMat3;
}

/** The frame that draws `args`' layers into a raster `pixelRatio` times their CSS size. */
export function planLayerRaster<TData>(args: LayerRasterArgs<TData>): LayerRasterPlan {
  const ratio = args.pixelRatio ?? 1;
  if (!(ratio > 0 && Number.isFinite(ratio))) {
    throw new RangeError(`planLayerRaster: pixelRatio must be a positive finite number, got ${ratio}`);
  }
  const { width, height } = args.size;
  return {
    commands: layerStackCommands(args, ratio),
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
    window: { x: 0, y: 0, dims: { width, height, dpr: ratio } },
    view: viewToMat3(args.view),
  };
}

/**
 * `args`' layers drawn into a raster at `pixelRatio`. Pass a
 * {@link RasterSession} to share one renderer across many renders; otherwise
 * one is opened for this render, with `options` saying where it draws, and
 * disposed after.
 */
export function renderLayersToPixels<TData>(
  args: LayerRasterArgs<TData>,
  session?: RasterSession | RasterSessionOptions,
): RasterImage {
  const plan = planLayerRaster(args);
  const owned = !(session && 'renderCommands' in session);
  const s = session && 'renderCommands' in session ? session : createRasterSession(session);
  try {
    return s.renderCommands(plan.commands, plan, {
      window: plan.window, view: plan.view, flattenTolerancePx: args.flattenTolerancePx,
    });
  } finally {
    if (owned) s.dispose();
  }
}
