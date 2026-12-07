import type { LensSourceHandle, LensSourceRequest } from './lensSource';

/** Clears the whole of `ctx`'s canvas: what a cell shows once its source has nothing left to draw. */
export function clearCell(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

/** One lens slot's canvas, painted by `paint` on the next visible frame after each request, and on every frame after
 *  that while `continuous` says so. */
export function attachFrameCell<C>(
  slot: HTMLElement,
  first: LensSourceRequest<C>,
  onFrame: (run: () => void) => void,
  paint: (ctx: CanvasRenderingContext2D, request: LensSourceRequest<C>) => void,
  continuous: () => boolean,
): LensSourceHandle<C> {
  const canvas = slot.ownerDocument.createElement('canvas');
  canvas.className = 'lk-loupe__canvas';
  slot.append(canvas);
  let request = first;
  let live = true;
  const size = () => {
    const w = Math.max(1, Math.round(request.size.width * request.dpr));
    const h = Math.max(1, Math.round(request.size.height * request.dpr));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
  };
  const run = () => {
    if (!live) return;
    try {
      const ctx = canvas.getContext('2d');
      if (ctx) paint(ctx, request);
    } finally {
      // A paint that throws, say while a resource is unavailable, still paints again once it recovers.
      if (continuous()) onFrame(run);
    }
  };
  size();
  onFrame(run);
  return {
    update(next) {
      request = next;
      size();
      onFrame(run);
    },
    detach() {
      live = false;
      canvas.remove();
    },
  };
}
