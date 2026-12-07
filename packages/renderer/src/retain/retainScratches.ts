import type { GpuDevice, GpuTarget } from '../gpu/types';

/**
 * The scratch buffers retained surfaces are drawn in, one per sample count, shared since retained draws never nest.
 * Each is kept between frames only at the size that frame's redraws at its sample count asked for: a surface
 * composited from what it kept asks nothing of it.
 */
export class RetainScratches {
  private readonly held = new Map<number, GpuTarget>();
  /** By sample count, the largest side each way this frame's redraws asked for. */
  private readonly need = new Map<number, { width: number; height: number }>();

  constructor(private readonly gpu: GpuDevice) {}

  get bytes(): number {
    let n = 0;
    for (const t of this.held.values()) n += t.bytes;
    return n;
  }

  /** The buffer with `samples` at least `width × height`, grown, never shrunk, within the frame. */
  targetFor(samples: number, width: number, height: number): GpuTarget {
    const n = this.need.get(samples);
    const w = Math.max(width, n?.width ?? 0), h = Math.max(height, n?.height ?? 0);
    this.need.set(samples, { width: w, height: h });
    const held = this.held.get(samples);
    const wantW = Math.max(w, held?.width ?? 0), wantH = Math.max(h, held?.height ?? 0);
    if (held && held.width === wantW && held.height === wantH) return held;
    this.drop(samples);
    // Multisampled as the canvas is, so a surface's edges match what drawing it on the canvas would have produced.
    const scratch = this.gpu.createTarget({ width: wantW, height: wantH, samples, stencil: true });
    this.held.set(samples, scratch);
    return scratch;
  }

  /** Free each buffer this frame drew nothing in, or larger than what it drew needed. */
  endFrame(): void {
    for (const [samples, held] of this.held) {
      const n = this.need.get(samples);
      if (!n || held.width > n.width || held.height > n.height) this.drop(samples);
    }
    this.need.clear();
  }

  releaseAll(): void {
    for (const samples of [...this.held.keys()]) this.drop(samples);
    this.need.clear();
  }

  private drop(samples: number): void {
    const held = this.held.get(samples);
    if (held) this.gpu.deleteTarget(held);
    this.held.delete(samples);
  }
}
