import {
  canvasPixelSource,
  type LoupePoint,
  type LoupeSize,
  loupeExtent,
  type PixelSource,
} from '@weasel-js/loupe';
import { createPart } from '@weasel-js/registry';
import { centerOn } from '../canvas/camera';
import { labScreenToWorld } from '../canvas/canvasCoords';
import {
  type CanvasLayerDescriptor,
  paintLayer,
  reportLayerError,
} from '../canvas/useLayerScheduler';
import { DEFAULT_FRAME, resolveFrame, type WorldFrame, type WorldSpec } from '../canvas/worldSpec';
import type { ViewTransform2D } from '../instrument/types';
import { resolveLoupeSource } from './sourceLens';
import { drawEnlarged } from './sources/captureRect';
import { clearCell } from './sources/frameCell';
import { axesOf, type PerAxis, patchSize } from './sources/lensAim';

/** The camera a lens of `size` shows a magnified region through, and
 *  the coordinate system it is read in — the instrument's own `WorldSpec`,
 *  resolved against the lens rather than the stack. */
export interface LensCamera {
  view: ViewTransform2D;
  frame: WorldFrame;
}

/**
 * What a lens aimed at `aim` renders the stack's layers through.
 *
 * The lens is its own viewport, so the world spec resolves against its box: an
 * instrument centred on its viewport is centred in the lens too.
 */
export function lensCamera(
  aim: LoupePoint,
  outer: ViewTransform2D,
  outerFrame: WorldFrame,
  factor: number,
  size: LoupeSize,
  worldSpec?: WorldSpec,
): LensCamera {
  const extent = loupeExtent(size);
  const frame = resolveFrame(worldSpec, extent);
  const world = labScreenToWorld(aim, outer, outerFrame);
  return { view: centerOn(world, outer.zoom * factor, extent, frame), frame };
}

/** A rectangle in a backing store's own device pixels. */
export interface SourceRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/** Backing px per CSS px, per axis. */
export interface BackingScale {
  x: number;
  y: number;
}

/**
 * Backing px per CSS px of `canvas` laid over `size`, per axis: a backing store sized by a DPR rounds to whole px,
 * so its scale is not quite that DPR. `dpr` where `size` has no extent.
 */
export function backingScaleOf(
  canvas: { width: number; height: number },
  size: { width: number; height: number },
  dpr: number,
): BackingScale {
  return {
    x: size.width > 0 ? canvas.width / size.width : dpr,
    y: size.height > 0 ? canvas.height / size.height : dpr,
  };
}

/**
 * The region a pixel-mode lens copies out of a presented canvas: `size /
 * factor` CSS px around `aim`, in that canvas' backing-store pixels, at `dpr`
 * backing px per CSS px, one number or one per axis.
 */
export function lensSourceRect(
  aim: LoupePoint,
  factor: number,
  size: LoupeSize,
  dpr: number | BackingScale,
): SourceRect {
  const { width, height } = loupeExtent(size);
  const spanX = width / factor;
  const spanY = height / factor;
  const kx = typeof dpr === 'number' ? dpr : dpr.x;
  const ky = typeof dpr === 'number' ? dpr : dpr.y;
  return {
    sx: (aim.x - spanX / 2) * kx,
    sy: (aim.y - spanY / 2) * ky,
    sw: spanX * kx,
    sh: spanY * ky,
  };
}

/**
 * A stack's layers as a sampler's sources, bottom first: each visible layer's
 * presented canvas, laid over the stack's `size`. A sampler over them reports
 * the color the stack shows at a point, its translucent layers composited onto
 * what lies beneath, and `null` where every layer is transparent — the honest
 * answer for a point showing nothing but the workspace behind.
 */
export function stackSources(
  layers: readonly CanvasLayerDescriptor[],
  canvases: ReadonlyMap<string, HTMLCanvasElement> | null,
  size: { width: number; height: number },
): PixelSource[] {
  const box = () => ({ x: 0, y: 0, width: size.width, height: size.height });
  const out: PixelSource[] = [];
  for (const layer of layers) {
    const canvas = layer.visible ? canvases?.get(layer.id) : undefined;
    const source = canvas ? resolveLoupeSource(canvas) : null;
    if (source) out.push(canvasPixelSource(source, box));
  }
  return out;
}

/** Whether a layer's failure has been logged from a lens: a lens repaints a failing layer every frame it is open. */
const lensFailure = createPart((_layer: CanvasLayerDescriptor) => ({ logged: false }));

function reportOnce(layer: CanvasLayerDescriptor, err: unknown): void {
  const seen = lensFailure(layer);
  if (seen.logged) return;
  seen.logged = true;
  reportLayerError(layer, err);
}

/** Re-runs each visible layer into `ctx` through the lens's camera, painted as `<CanvasStack>` paints it: from a fresh
 *  path, and with a layer that throws costing the others nothing. */
function drawLayers(
  ctx: CanvasRenderingContext2D,
  layers: readonly CanvasLayerDescriptor[],
  lens: LensCamera,
  { width, height }: { width: number; height: number },
  density: { x: number; y: number },
): void {
  // Each layer on a surface of its own, as `<CanvasStack>` gives it: one compositing with `destination-out` erases
  // only its own pixels, not the layers beneath.
  const scratch = scratchFor(ctx);
  for (const layer of layers) {
    if (!layer.visible) continue;
    if (!scratch) {
      // Straight onto the lens: no clear, which would erase the layers beneath, and a restore rather than a reset.
      ctx.save();
      try {
        ctx.beginPath();
        layer.render(ctx, lens.view, lens.frame);
      } catch (err) {
        reportOnce(layer, err);
      } finally {
        ctx.restore();
      }
      continue;
    }
    if (
      !paintLayer(
        scratch,
        layer,
        lens.view,
        lens.frame,
        { width, height, dpr: density },
        reportOnce,
      )
    )
      continue;
    // The scratch is the lens's backing size, so it is laid on pixel for pixel: under the density, its rounded width
    // would be stretched over the unrounded one and resampled.
    ctx.save();
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(scratch.canvas, 0, 0);
    } finally {
      ctx.restore();
    }
  }
}

/** Redraw the stack into a lens' own canvas. `mode` decides whether the layers
 *  are re-run at the lens camera or their presented pixels are enlarged. */
export function drawCanvasLens(
  ctx: CanvasRenderingContext2D,
  opts: {
    aim: LoupePoint;
    /** Lens px per CSS px of the stack, for both axes or each. */
    factor: PerAxis;
    diameter: LoupeSize;
    dpr: number;
    /** The density the stack's canvases are backed at, which a `pixel` lens copies from. Default `dpr`. */
    sourceDpr?: number;
    /** The CSS size the stack's canvases are laid over. Given, a `pixel` lens copies at each canvas's own backing
     *  scale over it, as the eyedropper reads it, rather than at `sourceDpr`. */
    sourceSize?: { width: number; height: number };
    mode: 'vector' | 'pixel';
    outer: ViewTransform2D;
    outerFrame?: WorldFrame;
    worldSpec?: WorldSpec;
    layers: readonly CanvasLayerDescriptor[];
    canvases: Map<string, HTMLCanvasElement>;
  },
): void {
  const { aim, factor, diameter, dpr, mode, outer, layers, canvases } = opts;
  const { width, height } = loupeExtent(diameter);
  // The whole backing store, in device px: rounded up from the lens's extent, its last column can hold pixels too.
  clearCell(ctx);
  ctx.save();
  try {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (mode === 'pixel') {
      const sourceDpr = opts.sourceDpr ?? dpr;
      for (const layer of layers) {
        if (!layer.visible) continue;
        const canvas = canvases.get(layer.id);
        if (!canvas || canvas.width === 0 || canvas.height === 0) continue;
        const k = opts.sourceSize ? backingScaleOf(canvas, opts.sourceSize, sourceDpr) : sourceDpr;
        const region = lensSourceRect(aim, 1, patchSize({ width, height }, factor), k);
        const scale = typeof k === 'number' ? { x: k, y: k } : k;
        drawEnlarged(ctx, canvas, region, scale, { aim, factor, size: { width, height }, dpr });
      }
      return;
    }

    // A camera zooms both axes alike: the rest of an uneven factor stretches what it draws.
    const { x: zoom, y } = axesOf(factor);
    const stretch = y / zoom;
    const extent = { width, height: height / stretch };
    const lens = lensCamera(
      aim,
      outer,
      opts.outerFrame ?? DEFAULT_FRAME,
      zoom,
      extent,
      opts.worldSpec,
    );
    const density = { x: dpr, y: dpr * stretch };
    ctx.setTransform(density.x, 0, 0, density.y, 0, 0);
    drawLayers(ctx, layers, lens, extent, density);
  } finally {
    ctx.restore();
  }
}

/** A 2D context of a canvas of its own beside `target`, that a layer is drawn on alone; null where none can be made. */
const scratchOf = createPart(
  (target: HTMLCanvasElement): CanvasRenderingContext2D | null =>
    target.ownerDocument?.createElement('canvas').getContext('2d') ?? null,
);

/** `ctx`'s scratch context, sized to its canvas; null where there is none apart from `ctx` itself. */
function scratchFor(ctx: CanvasRenderingContext2D): CanvasRenderingContext2D | null {
  const target = ctx.canvas as HTMLCanvasElement | undefined;
  if (!target || typeof target !== 'object') return null;
  const scratch = scratchOf(target);
  if (!scratch || scratch === ctx) return null;
  if (scratch.canvas.width !== target.width) scratch.canvas.width = target.width;
  if (scratch.canvas.height !== target.height) scratch.canvas.height = target.height;
  return scratch;
}
