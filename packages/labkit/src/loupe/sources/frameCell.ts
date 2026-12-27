import { mirrorTransform } from './lensAim';
import type { LensSourceHandle, LensSourceRequest } from './lensSource';

/** Clears the whole of `ctx`'s canvas: what a cell shows once its source has nothing left to draw. */
export function clearCell(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

/** The density of the screen `slot` is on, which a cell enlarging pixels already drawn is sized for: the pixel grid over
 *  it is, so both put a pixel's edge on the same device px. */
export const screenDensity = (slot: HTMLElement): number =>
  slot.ownerDocument.defaultView?.devicePixelRatio || 1;

const owners = new WeakMap<HTMLElement, () => void>();

/** One lens slot's canvas, painted by `paint` on the next visible frame after each request, and on every frame after
 *  that while `continuous` says so. `paint` answers the axes the cell shows what it drew mirrored on. The canvas holds `densityOf` px per CSS px, the request's own DPR by default. */
export function attachFrameCell<C>(
  slot: HTMLElement,
  first: LensSourceRequest<C>,
  onFrame: (run: () => void) => void,
  paint: (
    ctx: CanvasRenderingContext2D,
    request: LensSourceRequest<C>,
    density: number,
  ) => { x: boolean; y: boolean } | undefined,
  continuous: () => boolean,
  release: () => void = () => {},
  densityOf: (slot: HTMLElement, request: LensSourceRequest<C>) => number = (_, r) => r.dpr,
): LensSourceHandle<C> {
  const canvas = slot.ownerDocument.createElement('canvas');
  canvas.className = 'lk-loupe__canvas';
  owners.get(slot)?.();
  slot.append(canvas);
  let request = first;
  let live = true;
  const size = (): number => {
    const density = densityOf(slot, request);
    const w = Math.max(1, Math.round(request.size.width * density));
    const h = Math.max(1, Math.round(request.size.height * density));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    return density;
  };
  let pending = false;
  const schedule = () => {
    if (!live || pending) return;
    pending = true;
    try {
      onFrame(run);
    } catch (error) {
      pending = false;
      throw error;
    }
  };
  const run = () => {
    pending = false;
    if (!live) return;
    try {
      const density = size();
      const ctx = canvas.getContext('2d');
      const mirrored = ctx ? paint(ctx, request, density) : undefined;
      canvas.style.transform = mirrored ? mirrorTransform(mirrored) : '';
    } finally {
      // A paint that throws, say while a resource is unavailable, still paints again once it recovers.
      if (continuous()) schedule();
    }
  };
  const detach = () => {
    if (!live) return;
    live = false;
    owners.delete(slot);
    canvas.remove();
    release();
  };
  owners.set(slot, detach);
  try {
    size();
    schedule();
  } catch (error) {
    detach();
    throw error;
  }
  return {
    update(next) {
      if (!live) return;
      request = next;
      size();
      schedule();
    },
    detach,
  };
}
