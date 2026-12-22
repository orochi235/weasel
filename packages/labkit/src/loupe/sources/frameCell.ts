import type { LensSourceHandle, LensSourceRequest } from './lensSource';

/** Clears the whole of `ctx`'s canvas: what a cell shows once its source has nothing left to draw. */
export function clearCell(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

const owners = new WeakMap<HTMLElement, () => void>();

/** One lens slot's canvas, painted by `paint` on the next visible frame after each request, and on every frame after
 *  that while `continuous` says so. */
export function attachFrameCell<C>(
  slot: HTMLElement,
  first: LensSourceRequest<C>,
  onFrame: (run: () => void) => void,
  paint: (ctx: CanvasRenderingContext2D, request: LensSourceRequest<C>) => void,
  continuous: () => boolean,
  release: () => void = () => {},
): LensSourceHandle<C> {
  const canvas = slot.ownerDocument.createElement('canvas');
  canvas.className = 'lk-loupe__canvas';
  owners.get(slot)?.();
  slot.append(canvas);
  let request = first;
  let live = true;
  const size = () => {
    const w = Math.max(1, Math.round(request.size.width * request.dpr));
    const h = Math.max(1, Math.round(request.size.height * request.dpr));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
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
      const ctx = canvas.getContext('2d');
      if (ctx) paint(ctx, request);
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
