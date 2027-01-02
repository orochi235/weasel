/**
 * The GL texture every gradient's ramp lives in.
 *
 * Each unique ramp is written once to its own **row** of one RGBA texture (`rampRow.ts`), keyed by its stops and how
 * they blend. One texture rather than one per ramp is what lets a gradient take a batch texture slot the way a bitmap or
 * a font atlas does: every gradient in a frame samples the same unit, so a run does not break per gradient. The atlas is
 * GL-context-bound; discard and recreate on context loss.
 */

import { colorRampKey, type ColorRamp } from '@weasel-js/paint';
import type { GpuDevice, GpuTexture } from '../gpu/types';
import { encodeRampRow, RAMP_WIDTH } from './rampRow';

/**
 * Fixed atlas height, so a returned row stays where it is until recycled.
 *
 * WebGL2 guarantees `MAX_TEXTURE_SIZE` of at least 2048, so this is available
 * everywhere without a `getParameter` — which the GL recorder would answer with
 * a recording function rather than a number. A cap is also what bounds an
 * animating gradient, which mints a new ramp every frame and would
 * otherwise grow the atlas until it could not grow again.
 */
export const RAMP_ATLAS_MAX_ROWS = 1024;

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
   * Write `ramp` to a row and return it, reusing the row an identical ramp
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

    // Encoded before a row is claimed: a stop that fails to parse must leave every row where it was.
    const texels = encodeRampRow(ramp);
    const texture = this.texture ??= this.gpu.createTexture('rgba8',
      { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' },
      { width: RAMP_WIDTH, height: RAMP_ATLAS_MAX_ROWS, data: null });
    const full = this.rowByKey.size === RAMP_ATLAS_MAX_ROWS;
    const row = full ? this.leastRecent()[1] : this.rowByKey.size;
    this.gpu.writeSubTexture(texture, 0, row, texels.length / 4, 1, texels);
    // Only once written: a write that throws leaves every row with the ramp it had.
    if (full) this.rowByKey.delete(this.leastRecent()[0]);
    this.rowByKey.set(key, row);
    return row;
  }

  /** Whether a deferred draw must flush before uploading a ramp that recycles an occupied row. */
  wouldReshape(ramp: ColorRamp): boolean {
    return this.rowByKey.size === RAMP_ATLAS_MAX_ROWS && !this.rowByKey.has(colorRampKey(ramp));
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
