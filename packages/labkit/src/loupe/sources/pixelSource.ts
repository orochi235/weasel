import {
  type CanvasSource,
  createSampler,
  imageSizeOf,
  type LoupePoint,
  type PixelSource,
  sourceRegion,
} from '@weasel-js/loupe';
import { applyAffine, type SourcePlacement } from '../placement';
import { insideClip } from '../placementClip';
import {
  clipIn,
  drawSourceLens,
  hasArea,
  type LoupeSource,
  resolveLoupeSource,
  shownIn,
  showsAll,
  sourcePlacementIn,
  toFrame,
} from '../sourceLens';
import { createCanvasHold } from './canvasHold';
import { captureRect, captureTurned, createCaptureSides, sideOf, wholePixels } from './captureRect';
import { attachFrameCell, clearCell, screenDensity } from './frameCell';
import { aimIn, lensAimIn, patchSize } from './lensAim';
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

/** Backing px per host px of `src` as `placement` lays it, along the host's x axis. */
function densityOf(src: CanvasSource, placement: SourcePlacement): number {
  const backing = imageSizeOf(src.frame() ?? src.canvas);
  if (placement.upright)
    return placement.upright.width > 0 ? backing.width / placement.upright.width : 1;
  const m = toFrame(placement, backing);
  return Math.hypot(m.a, m.b);
}

/** `src` as one layer of a sampled picture: a host point lands on the pixel of its frame `placement` puts there, and
 *  on none outside the part it shows. It does not hold `src`: a captured one answers only while something has it
 *  retained. */
function placedPixelSource(src: CanvasSource, placement: () => SourcePlacement): PixelSource {
  return {
    pixel(p: LoupePoint) {
      const placed = placement();
      if (!hasArea(placed.box)) return null;
      // The frame's own size: a capture taken before the canvas was resized still covers the box.
      const frame = src.frame();
      if (!frame) return null;
      const backing = imageSizeOf(frame);
      if (!(backing.width > 0 && backing.height > 0)) return null;
      const b = placed.upright;
      if (b && showsAll(placed)) {
        return src.pixel({
          x: ((p.x - b.x) * backing.width) / b.width,
          y: ((p.y - b.y) * backing.height) / b.height,
        });
      }
      const at = applyAffine(toFrame(placed, backing), p);
      const shown = shownIn(placed, backing);
      const inside =
        at.x >= shown.sx &&
        at.y >= shown.sy &&
        at.x < shown.sx + shown.sw &&
        at.y < shown.sy + shown.sh;
      if (!inside || (placed.clip && !insideClip(placed.clip, applyAffine(placed.toBitmap, p)))) {
        return null;
      }
      return src.pixel(at);
    },
  };
}

/** The lens's patch of `src`'s frame, as a `LensCapture` in the orientation the page shows it, or why there is
 *  none. */
async function capturePixels<C>(
  src: CanvasSource,
  el: HTMLElement | null,
  placement: SourcePlacement,
  request: LensSourceRequest<C>,
  sides: ReturnType<typeof createCaptureSides>,
): Promise<LensCapture | { reason: string }> {
  const frame = src.frame();
  if (!frame) return { reason: NO_FRAME };
  const { aim, factor, mirrored } = lensAimIn(el, request);
  // Read now: the canvas can be resized while the bitmap is made, and the crop is taken at this size.
  const backing = imageSizeOf(frame);
  const span = patchSize(request.size, factor);
  const box = placement.upright;
  if (!box || placement.clip) {
    const shown = shownIn(placement, backing);
    const got = await captureTurned(
      el?.ownerDocument,
      frame,
      toFrame(placement, backing),
      shown,
      aim,
      span,
      clipIn(placement, backing),
    );
    if (!got) return { reason: NO_FRAME };
    sides.keep(sideOf(request), got.bitmap);
    return {
      bitmap: got.bitmap,
      dpr: got.k.x,
      box: { width: got.bitmap.width / got.k.x, height: got.bitmap.height / got.k.y },
      at: { x: aim.x - got.origin.x, y: aim.y - got.origin.y },
      drawn: factor,
      mirrored,
    };
  }
  const rect = wholePixels(sourceRegion(aim, 1, span, box, backing));
  const { sx, sy, sw, sh } = rect;
  const clip = showsAll(placement) ? undefined : shownIn(placement, backing);
  const bitmap = await captureRect(el?.ownerDocument, [frame], rect, clip);
  if (!bitmap) return { reason: NO_FRAME };
  sides.keep(sideOf(request), bitmap);
  const kx = box.width > 0 ? backing.width / box.width : 1;
  const ky = box.height > 0 ? backing.height / box.height : 1;
  return {
    bitmap,
    dpr: kx,
    box: { width: sw / kx, height: sh / ky },
    at: { x: aim.x - box.x - sx / kx, y: aim.y - box.y - sy / ky },
    drawn: factor,
    mirrored,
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
  const ready = (
    src: CanvasSource | null,
  ):
    | { src: CanvasSource; el: HTMLElement | null; placement: SourcePlacement }
    | { reason: string } => {
    if (!src) return { reason: NO_CANVAS };
    const el = host();
    const placement = sourcePlacementIn(src, el);
    return hasArea(placement.box) ? { src, el, placement } : { reason: NOT_SHOWN };
  };
  const reading = createCanvasHold(source, (src) => !('reason' in ready(src)));
  const sides = createCaptureSides();
  const sampler = createSampler(() => {
    const src = resolveLoupeSource(source);
    return src ? [placedPixelSource(src, () => sourcePlacementIn(src, host()))] : [];
  });
  return {
    kind: 'pixels',
    produces: 'pixels',
    label: () => {
      const src = resolveLoupeSource(source);
      const k = src ? densityOf(src, sourcePlacementIn(src, host())) : 1;
      return `Pixels ${Math.round(k * 100) / 100}×`;
    },
    status: () => {
      const current = ready(resolveLoupeSource(source));
      return 'reason' in current ? current.reason : true;
    },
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
      return attachFrameCell(
        slot,
        request,
        onFrame,
        (ctx, r, dpr) => {
          const current = ready(reading.resolve());
          if ('reason' in current) {
            clearCell(ctx);
            return;
          }
          const { src, el, placement } = current;
          const { mirrored, ...lens } = lensAimIn(el, r);
          drawSourceLens(ctx, {
            ...lens,
            diameter: r.size,
            dpr,
            source: src,
            placement,
          });
          return mirrored;
        },
        () => true,
        () => reading.count(-1),
        screenDensity,
      );
    },
    async capture(request): Promise<LensCapture | { reason: string }> {
      const current = ready(reading.holdAwhile());
      if ('reason' in current) return current;
      return capturePixels(current.src, current.el, current.placement, request, sides);
    },
  };
}
