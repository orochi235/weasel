/**
 * CPU gradient-ramp builder + the GL texture every baked ramp lives in.
 *
 * Each unique stop list is baked once into a 256-texel strip and written to its
 * own **row** of one RGBA texture, keyed by the serialized stops. One
 * texture rather than one per ramp is what lets a gradient take a batch texture
 * slot the way a bitmap or a font atlas does: every gradient in a frame samples
 * the same unit, so a run does not break per gradient. The atlas is
 * GL-context-bound; discard and recreate on context loss.
 *
 * Texels are stored premultiplied, so linear filtering between two of them blends
 * as the paint's own sampler does, a transparent stop lending no color. A shader
 * divides the alpha back out before its color matrix.
 */

import type { ColorSpace, GradStop } from '@weasel-js/paint';
import { resolveGradientStops, sampleResolvedStops } from '@weasel-js/paint';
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

/** Rows the atlas starts at, doubling from there. */
const INITIAL_ROWS = 16;

/**
 * Rows the atlas stops growing at, past which the least recently used row is
 * recycled.
 *
 * WebGL2 guarantees `MAX_TEXTURE_SIZE` of at least 2048, so this is available
 * everywhere without a `getParameter` — which the GL recorder would answer with
 * a recording function rather than a number. A cap is also what bounds an
 * animating gradient, which mints a new stop list every frame and would
 * otherwise grow the atlas until it could not grow again.
 */
export const RAMP_ATLAS_MAX_ROWS = 1024;

/** Bake gradient stops into a 256-entry RGBA lookup strip, which the shader
 *  samples instead of evaluating stops per fragment. `space` is the gradient's
 *  `interpolate` — the ramp is where a non-sRGB blend is paid for, once. */
export function buildGradientRamp(stops: GradStop[], space: ColorSpace = 'rgb'): Uint8ClampedArray {
  return bakeRamp(stops, space, false);
}

/** The strip `buildGradientRamp` bakes, its color channels multiplied by alpha before rounding when `premultiply`. */
function bakeRamp(stops: GradStop[], space: ColorSpace, premultiply: boolean): Uint8ClampedArray {
  const data = new Uint8ClampedArray(RAMP_WIDTH * 4);
  if (stops.length === 0) return data;

  const resolved = resolveGradientStops(stops);
  for (let i = 0; i < RAMP_WIDTH; i++) {
    const [r, g, b, a] = sampleResolvedStops(resolved, i / (RAMP_WIDTH - 1), space);
    const k = premultiply ? a * 255 : 255;
    data[i * 4]     = r * k;
    data[i * 4 + 1] = g * k;
    data[i * 4 + 2] = b * k;
    data[i * 4 + 3] = a * 255;
  }

  return data;
}

/** The row identity: the stop fields the baker reads, read the same way, so a stop whose fields are getters keys
 *  by their values. Two gradients with the same stops and different `interpolate` bake to different texels, so the
 *  space is part of the key. */
function rampKey(stops: GradStop[], space: ColorSpace): string {
  // String() keeps NaN and both infinities apart, which JSON writes alike as null and stops resolve each differently.
  return `${space}|${JSON.stringify(stops.map((s) => [String(s.offset), s.color]))}`;
}

export class GradientRampAtlas {
  /** Row per stop list, in least-recently-used order: a hit re-inserts, so the
   *  first entry is the row a full atlas recycles. */
  private readonly rowByKey = new Map<string, number>();
  private texture: GpuTexture | null = null;
  private rows = 0;
  /** Mirror of the texture, so growth can respecify it without re-baking every
   *  ramp it already holds. */
  private pixels = new Uint8ClampedArray(0);
  private totalQueries = 0;
  private cacheHits = 0;

  constructor(private readonly gpu: GpuDevice) {}

  /** Rows the atlas currently holds — its texture height. */
  get height(): number {
    return this.rows;
  }

  /**
   * Bake `stops` into a row and return it, reusing the row an identical stop
   * list already holds.
   *
   * **A returned row outlives the frame only while the atlas has room.** Past
   * `RAMP_ATLAS_MAX_ROWS` an upload recycles the least recently used row, which
   * rewrites texels a row handed out earlier still names. Nothing that defers
   * its draw past this call may hold a row across another `upload` without
   * arranging to be flushed first.
   */
  upload(stops: GradStop[], space: ColorSpace = 'rgb'): number {
    const key = rampKey(stops, space);
    this.totalQueries++;
    const existing = this.rowByKey.get(key);
    if (existing !== undefined) {
      this.cacheHits++;
      this.rowByKey.delete(key);
      this.rowByKey.set(key, existing);
      return existing;
    }

    // Baked before a row is claimed: a stop that fails to parse must leave every row where it was.
    const ramp = bakeRamp(stops, space, true);
    const row = this.claimRow();
    this.writeRow(row, ramp);
    this.rowByKey.set(key, row);
    return row;
  }

  /**
   * Whether uploading `stops` would move where existing rows sit — by growing
   * the atlas, which changes every row's `v`, or by recycling one, which
   * rewrites its texels.
   *
   * Anything holding a row past this call asks first and gets itself out of
   * the way, because neither can be undone once it has happened.
   */
  wouldReshape(stops: GradStop[], space: ColorSpace = 'rgb'): boolean {
    // An atlas holding nothing has no row to move, so its first growth is free.
    if (this.rowByKey.size === 0) return false;
    return !this.rowByKey.has(rampKey(stops, space))
      && this.rowByKey.size >= this.rows;
  }

  /**
   * The `v` a row is sampled at — its center.
   *
   * The center is load-bearing: the atlas filters LINEAR, so a `v` anywhere
   * else blends the ramp beside it into this one. At the center the neighbor's
   * weight is exactly zero.
   */
  rowV(row: number): number {
    return (row + 0.5) / (this.rows || 1);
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
   * Delete the atlas texture and forget every row in it. The CPU mirror goes
   * with it, so the atlas is refillable afterward. Stats are left as-is.
   */
  free(): void {
    if (this.texture) this.gpu.deleteTexture(this.texture);
    this.texture = null;
    this.rows = 0;
    this.pixels = new Uint8ClampedArray(0);
    this.rowByKey.clear();
  }

  /** The row the next ramp is written to: a free one, a taller atlas, or the
   *  least recently used row of a full one. */
  private claimRow(): number {
    if (this.rowByKey.size < this.rows) return this.rowByKey.size;
    if (this.rows < RAMP_ATLAS_MAX_ROWS) {
      this.resize(this.rows === 0 ? INITIAL_ROWS : this.rows * 2);
      return this.rowByKey.size;
    }
    const [lruKey, lruRow] = this.rowByKey.entries().next().value as [string, number];
    this.rowByKey.delete(lruKey);
    return lruRow;
  }

  /** Grow to `rows`, keeping every row at the index it already had — a row
   *  index is a stable name, and callers hold them. */
  private resize(rows: number): void {
    const next = new Uint8ClampedArray(RAMP_WIDTH * rows * 4);
    next.set(this.pixels);
    // The texture first: an allocation that throws leaves the atlas as it was, to try again.
    const data = { width: RAMP_WIDTH, height: rows, data: next };
    if (!this.texture) {
      this.texture = this.gpu.createTexture('rgba8',
        { min: 'linear', mag: 'linear', wrapS: 'clamp', wrapT: 'clamp' }, data);
    } else {
      this.gpu.writeTexture(this.texture, data);
    }
    this.pixels = next;
    this.rows = rows;
  }

  private writeRow(row: number, ramp: Uint8ClampedArray): void {
    this.pixels.set(ramp, row * RAMP_WIDTH * 4);
    this.gpu.writeSubTexture(this.texture!, 0, row, RAMP_WIDTH, 1, ramp);
  }
}
