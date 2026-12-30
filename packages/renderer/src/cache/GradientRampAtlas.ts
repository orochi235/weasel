/**
 * CPU gradient-ramp builder + the GL texture every baked ramp lives in.
 *
 * Each unique ramp is baked once into a 256-texel strip and written to its
 * own **row** of one RGBA texture, keyed by its stops and how they blend. One
 * texture rather than one per ramp is what lets a gradient take a batch texture
 * slot the way a bitmap or a font atlas does: every gradient in a frame samples
 * the same unit, so a run does not break per gradient. The atlas is
 * GL-context-bound; discard and recreate on context loss.
 *
 * Texels are stored premultiplied, so linear filtering between two of them
 * blends as the stops do; a shader reads a sample's color through `straightRgb`.
 */

import { colorRampKey, colorSampler, type ColorRamp } from '@weasel-js/paint';
import type { GpuDevice, GpuTexture } from '../gpu/types';

/** Texels across one ramp — the resolution a gradient is sampled at. */
export const RAMP_WIDTH = 256;

/** Ramp position → texture `u`. Texel `i` holds position `i / (RAMP_WIDTH - 1)`
 *  at its center, `(i + 0.5) / RAMP_WIDTH`, so sampling at the position itself
 *  would land up to half a texel off. */
export const RAMP_U_SCALE = (RAMP_WIDTH - 1) / RAMP_WIDTH;
export const RAMP_U_OFFSET = 0.5 / RAMP_WIDTH;

/** That map as a GLSL or WGSL expression over `t`. */
export function rampU(t: string): string {
  return `(${t} * ${RAMP_U_SCALE} + ${RAMP_U_OFFSET})`;
}

/**
 * Fixed atlas height, so a returned row has one sampling coordinate until recycled.
 *
 * WebGL2 guarantees `MAX_TEXTURE_SIZE` of at least 2048, so this is available
 * everywhere without a `getParameter` — which the GL recorder would answer with
 * a recording function rather than a number. A cap is also what bounds an
 * animating gradient, which mints a new ramp every frame and would
 * otherwise grow the atlas until it could not grow again.
 */
export const RAMP_ATLAS_MAX_ROWS = 1024;

/** Bake a ramp from 0 to 1 into a 256-entry premultiplied RGBA lookup strip, which the shader
 *  samples instead of evaluating stops per fragment: every blend, hue direction, and easing
 *  `colorSampler` reads is paid for here, once. Throws naming a color it cannot read. */
export function buildGradientRamp(ramp: ColorRamp): Uint8ClampedArray {
  const data = new Uint8ClampedArray(RAMP_WIDTH * 4);
  const at = colorSampler(ramp);
  for (let i = 0; i < RAMP_WIDTH; i++) {
    const [r, g, b, a] = at(i / (RAMP_WIDTH - 1));
    data[i * 4]     = r * a * 255;
    data[i * 4 + 1] = g * a * 255;
    data[i * 4 + 2] = b * a * 255;
    data[i * 4 + 3] = a * 255;
  }

  return data;
}

export class GradientRampAtlas {
  /** Row per ramp, in least-recently-used order: a hit re-inserts, so the
   *  first entry is the row a full atlas recycles. */
  private readonly rowByKey = new Map<string, number>();
  private texture: GpuTexture | null = null;
  private totalQueries = 0;
  private cacheHits = 0;

  constructor(private readonly gpu: GpuDevice) {}

  /** Rows the atlas currently holds — its texture height. */
  get height(): number {
    return this.texture ? RAMP_ATLAS_MAX_ROWS : 0;
  }

  /**
   * Bake `ramp` into a row and return it, reusing the row an identical ramp
   * already holds. A gradient paint is its own ramp.
   *
   * **A returned row outlives the frame only while the atlas has room.** Past
   * `RAMP_ATLAS_MAX_ROWS` an upload recycles the least recently used row, which
   * rewrites texels a row handed out earlier still names. Nothing that defers
   * its draw past this call may hold a row across another `upload` without
   * arranging to be flushed first.
   */
  upload(ramp: ColorRamp): number {
    const key = colorRampKey(ramp);
    this.totalQueries++;
    const existing = this.rowByKey.get(key);
    if (existing !== undefined) {
      this.cacheHits++;
      this.rowByKey.delete(key);
      this.rowByKey.set(key, existing);
      return existing;
    }

    // Baked before a row is claimed: a stop that fails to parse must leave every row where it was.
    const texels = buildGradientRamp(ramp);
    const texture = this.texture ??= this.gpu.createTexture('rgba8',
      { min: 'linear', mag: 'linear', wrapS: 'clamp', wrapT: 'clamp' },
      { width: RAMP_WIDTH, height: RAMP_ATLAS_MAX_ROWS, data: null });
    const full = this.rowByKey.size === RAMP_ATLAS_MAX_ROWS;
    const row = full ? this.leastRecent()[1] : this.rowByKey.size;
    this.gpu.writeSubTexture(texture, 0, row, RAMP_WIDTH, 1, texels);
    // Only once written: a write that throws leaves every row with the ramp it had.
    if (full) this.rowByKey.delete(this.leastRecent()[0]);
    this.rowByKey.set(key, row);
    return row;
  }

  /** Whether a deferred draw must flush before uploading a ramp that recycles an occupied row. */
  wouldReshape(ramp: ColorRamp): boolean {
    return this.rowByKey.size === RAMP_ATLAS_MAX_ROWS && !this.rowByKey.has(colorRampKey(ramp));
  }

  /**
   * The `v` a row is sampled at — its center.
   *
   * The center is load-bearing: the atlas filters LINEAR, so a `v` anywhere
   * else blends the ramp beside it into this one. At the center the neighbor's
   * weight is exactly zero.
   */
  rowV(row: number): number {
    return (row + 0.5) / RAMP_ATLAS_MAX_ROWS;
  }

  /** The atlas texture; `null` until a ramp is uploaded. */
  atlas(): GpuTexture | null {
    return this.texture;
  }

  hitRate(): number {
    if (this.totalQueries === 0) return 0;
    return this.cacheHits / this.totalQueries;
  }

  resetStats(): void {
    this.totalQueries = 0;
    this.cacheHits = 0;
  }

  /**
   * Delete the atlas texture and forget every row in it. The atlas is refillable afterward.
   */
  free(): void {
    if (this.texture) this.gpu.deleteTexture(this.texture);
    this.texture = null;
    this.rowByKey.clear();
  }

  private leastRecent(): [key: string, row: number] {
    return this.rowByKey.entries().next().value as [string, number];
  }

}
