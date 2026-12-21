/** The canvas contexts a live WebGPU renderer has configured. A WebGPU canvas presents each renderer's whole
 *  private buffer every frame, so a second renderer on one context would erase the first. */
const claimed = new WeakSet<GPUCanvasContext>();

/** Take `context` for one renderer, refusing one another renderer holds. */
export function claimCanvasContext(context: GPUCanvasContext): void {
  if (claimed.has(context)) {
    throw new Error('WeaselRenderer: another renderer already draws to this canvas with WebGPU, which presents the '
      + 'whole canvas from each renderer and so cannot share it; share a canvas between renderers with WebGL');
  }
  claimed.add(context);
}

/** Give `context` up, for the next renderer to take. */
export function releaseCanvasContext(context: GPUCanvasContext): void {
  claimed.delete(context);
}
