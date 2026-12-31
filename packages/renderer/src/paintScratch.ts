/**
 * The offscreen color buffer a registered paint kind renders into when what it
 * fills is not a path: atlas glyphs, whose coverage then masks what it drew.
 *
 * Buffers grow in powers of two and share capacity where the combined
 * area stays within MAX_WASTE. A frame can reuse separate targets for shapes
 * with incompatible aspect ratios. The region is clamped to the drawing
 * buffer. Targets have no stencil; the clip applies to the glyphs sampling them.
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

interface ScratchSlot {
  buffer: PaintScratchTarget;
  touched: boolean;
}

export class PaintScratch {
  private readonly slots: ScratchSlot[] = [];

  constructor(private readonly gpu: GpuDevice) {}

  /** A buffer at least `width` × `height` device pixels. Its contents are
   *  whatever the last user left; the caller clears the region it uses. */
  acquire(width: number, height: number): PaintScratchTarget {
    const slots = this.slots;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (slot.buffer.width >= width && slot.buffer.height >= height) {
        slot.touched = true;
        return slot.buffer;
      }
    }
    const limit = this.gpu.limits.maxTextureSize ?? Infinity;
    const needW = Math.min(pow2(width), limit);
    const needH = Math.min(pow2(height), limit);
    for (const slot of slots) {
      const have = slot.buffer;
      const w = Math.max(have.width, needW), h = Math.max(have.height, needH);
      if (w * h > MAX_WASTE * Math.max(needW * needH, have.width * have.height)) continue;
      slot.buffer = this.create(w, h);
      slot.touched = true;
      this.gpu.deleteTarget(have.target);
      return slot.buffer;
    }
    const buffer = this.create(needW, needH);
    slots.push({ buffer, touched: true });
    return buffer;
  }

  beginFrame(): void {
    const slots = this.slots;
    let live = 0;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (slot.touched) {
        slot.touched = false;
        slots[live++] = slot;
      } else this.gpu.deleteTarget(slot.buffer.target);
    }
    slots.length = live;
  }

  release(): void {
    for (const { buffer } of this.slots) this.gpu.deleteTarget(buffer.target);
    this.slots.length = 0;
  }

  private create(width: number, height: number): PaintScratchTarget {
    return { target: this.gpu.createTarget({ width, height, filter: 'nearest' }), width, height };
  }
}

function pow2(n: number): number {
  let side = MIN_SIDE;
  while (side < n) side *= 2;
  return side;
}
