import type { Rect } from '@weasel-js/geom';
import {
  type CanvasSource,
  canvasPixelSource,
  createSampler,
  type LoupePoint,
  sourceRegion,
} from '@weasel-js/loupe';
import { contentBoxOf } from '@weasel-js/routing';
import {
  drawSourceLens,
  hasArea,
  imageSizeOf,
  type LoupeSource,
  resolveLoupeSource,
  sourceBoxIn,
} from '../sourceLens';
import { createCanvasHold } from './canvasHold';
import { captureRect, createCaptureSides, sideOf, wholePixels } from './captureRect';
import { attachFrameCell, clearCell } from './frameCell';
import type { LensCapture, LensSource, LensSourceRequest } from './lensSource';

/** Options for {@link createPixelSource}. */
export interface PixelSourceOptions {
  /** The canvas whose pixels a lens enlarges: one labkit drew or one it has never seen, 2D or WebGL. */
  source: LoupeSource;
  /** The element the canvas's box is measured against. Omitted, client px. */
  host?: () => HTMLElement | null;
  /** Runs a function on the next visible frame, once however many arrive before then: `useFrameSchedule`'s. */
  onFrame: (run: () => void) => void;
}

/** Why a pixel source cannot answer: its getter has handed it no canvas yet. */
export const NO_CANVAS = 'no canvas to read';
/** Why a capture has no pixels: the canvas is on the page but not shown, so it has no box to read. */
export const NOT_SHOWN = 'the canvas is not shown';
/** Why a capture has no pixels: a captured canvas has not been drawn since the lens began reading it. */
export const NO_FRAME = 'the canvas has no frame yet';

export { CAPTURE_HOLD_MS } from './canvasHold';

/** The reticle in the px `box` is measured in: `host`'s own, or client px with no host. */
function aimIn(host: HTMLElement | null, reticle: LoupePoint): LoupePoint {
  if (!host) return reticle;
  const b = contentBoxOf(host);
  return { x: (reticle.x - b.left) / b.scale.x, y: (reticle.y - b.top) / b.scale.y };
}

/** Backing px per CSS px of `src` over `box`. */
const densityOf = (src: CanvasSource, box: Rect) =>
  box.width > 0 ? src.canvas.width / box.width : 1;

/** The lens's patch of `src`'s frame, as a `LensCapture`, or why there is none. */
async function capturePixels<C>(
  src: CanvasSource,
  el: HTMLElement | null,
  request: LensSourceRequest<C>,
  sides: ReturnType<typeof createCaptureSides>,
): Promise<LensCapture | { reason: string }> {
  const box = sourceBoxIn(src, el);
  if (!hasArea(box)) return { reason: NOT_SHOWN };
  const frame = src.frame();
  if (!frame) return { reason: NO_FRAME };
  const aim = aimIn(el, request.reticle);
  // Read now: the canvas can be resized while the bitmap is made, and the crop is taken at this size.
  const backing = imageSizeOf(frame);
  const rect = wholePixels(sourceRegion(aim, request.factor, request.size, box, backing));
  const { sx, sy, sw, sh } = rect;
  const bitmap = await captureRect(el?.ownerDocument, [frame], rect);
  if (!bitmap) return { reason: NO_FRAME };
  sides.keep(sideOf(request), bitmap);
  const kx = box.width > 0 ? backing.width / box.width : 1;
  const ky = box.height > 0 ? backing.height / box.height : 1;
  return {
    bitmap,
    dpr: kx,
    box: { width: sw / kx, height: sh / ky },
    at: { x: aim.x - box.x - sx / kx, y: aim.y - box.y - sy / ky },
  };
}

/**
 * A Pixels source over any canvas: each lens enlarges the canvas's pixels around its reticle with smoothing off,
 * redrawn every visible frame, since the canvas moves on its own schedule. A captured canvas is held while a lens is
 * attached, and for {@link CAPTURE_HOLD_MS} after each `capture` or `sample`.
 */
export function createPixelSource<C>({
  source,
  host = () => null,
  onFrame,
}: PixelSourceOptions): LensSource<C> {
  const reading = createCanvasHold(source);
  const sides = createCaptureSides();
  const sampler = createSampler(() => {
    const src = resolveLoupeSource(source);
    return src ? [canvasPixelSource(src, () => sourceBoxIn(src, host()))] : [];
  });
  return {
    kind: 'pixels',
    produces: 'pixels',
    label: () => {
      const src = resolveLoupeSource(source);
      const k = src ? densityOf(src, sourceBoxIn(src, host())) : 1;
      return `Pixels ${Math.round(k * 100) / 100}×`;
    },
    status: () => (resolveLoupeSource(source) ? true : NO_CANVAS),
    subscribe: reading.subscribe,
    refresh() {
      reading.resolve();
    },
    sample(client) {
      // An eyedropper with no lens attached is a reader too: a captured canvas has no frame unless held.
      reading.holdAwhile();
      const got = sampler.sample(aimIn(host(), client));
      return typeof got === 'string' ? got : null;
    },
    attach(slot, request) {
      reading.count(1);
      const cell = attachFrameCell(
        slot,
        request,
        onFrame,
        (ctx, r) => {
          const src = reading.resolve();
          if (!src) return clearCell(ctx);
          const el = host();
          drawSourceLens(ctx, {
            aim: aimIn(el, r.reticle),
            factor: r.factor,
            diameter: r.size,
            dpr: r.dpr,
            source: src,
            box: sourceBoxIn(src, el),
          });
        },
        () => true,
      );
      let attached = true;
      return {
        update: cell.update,
        detach() {
          if (!attached) return;
          attached = false;
          cell.detach();
          reading.count(-1);
        },
      };
    },
    async capture(request): Promise<LensCapture | { reason: string }> {
      const src = reading.holdAwhile();
      if (!src) return { reason: NO_CANVAS };
      return capturePixels(src, host(), request, sides);
    },
  };
}
