/**
 * The offscreen color buffer a registered paint kind renders into when what it
 * fills is not a path: atlas glyphs, whose coverage then masks what it drew.
 *
 * One per renderer, grown in powers of two to cover the regions asked of it
 * and never shrunk below the last one, so a frame of differently sized text
 * groups reallocates a few times and then not at all. Growth keeps the old
 * width beside a new height (or the reverse) only while the result stays
 * within {@link MAX_WASTE} times the larger region's own area: a wide run and
 * a tall block must not leave a buffer the product of both. The region is clamped to the drawing buffer,
 * which bounds the buffer too. It has no stencil: nothing drawn into it is
 * clipped — the clip applies to the glyphs sampling it.
 */

import type { GpuDevice, GpuTarget } from './gpu/types';

export interface PaintScratchTarget {
  /** Its color, sampled NEAREST: the region is laid on the device-pixel grid,
   *  so every fragment reading it lands on a texel center and NEAREST is exact. */
  readonly target: GpuTarget;
  /** Texture size, at least the region asked for. */
  readonly width: number;
  readonly height: number;
}

const MIN_SIDE = 64;
/** How many times the larger of the two regions' areas a grown buffer may cover. */
const MAX_WASTE = 2;

export class PaintScratch {
  private target: PaintScratchTarget | null = null;

  constructor(private readonly gpu: GpuDevice) {}

  /** A buffer at least `width` × `height` device pixels. Its contents are
   *  whatever the last user left; the caller clears the region it uses. */
  acquire(width: number, height: number): PaintScratchTarget {
    const have = this.target;
    if (have && have.width >= width && have.height >= height) return have;
    const limit = this.gpu.limits.maxTextureSize ?? Infinity;
    const needW = Math.min(pow2(width), limit);
    const needH = Math.min(pow2(height), limit);
    let w = Math.max(have?.width ?? 0, needW);
    let h = Math.max(have?.height ?? 0, needH);
    const larger = Math.max(needW * needH, have ? have.width * have.height : 0);
    if (w * h > MAX_WASTE * larger) { w = needW; h = needH; }
    this.release();
    this.target = { target: this.gpu.createTarget({ width: w, height: h, filter: 'nearest' }), width: w, height: h };
    return this.target;
  }

  /** Drop the buffer. Called on dispose and on context restore, where the
   *  handles are already dead and only the bookkeeping has to go. */
  release(): void {
    if (!this.target) return;
    this.gpu.deleteTarget(this.target.target);
    this.target = null;
  }
}

function pow2(n: number): number {
  let side = MIN_SIDE;
  while (side < n) side *= 2;
  return side;
}
