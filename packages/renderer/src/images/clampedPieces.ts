/** A quad whose source leaves its bitmap, as quads that each stay in it: for a target that does not clamp to edge. */
import type { Rect } from '@weasel-js/geom';

/** Where a quad samples and lands. */
export interface SampledQuad extends Rect {
  /** In bitmap pixels from the top-left. */
  source: Rect;
  flipX?: boolean;
  flipY?: boolean;
}

/** One axis of a source range split where it leaves the bitmap: each piece's span of the range, and the
 *  bitmap span it draws, an edge texel's outer half where the range runs past that edge. */
function clampedSpans(lo: number, size: number, extent: number): { from: number; to: number; s0: number; s1: number }[] {
  const hi = lo + size;
  const edge = Math.min(0.5, extent / 2);
  const spans = [
    { from: lo, to: Math.min(hi, 0), s0: 0, s1: edge },
    { from: Math.max(lo, 0), to: Math.min(hi, extent), s0: Math.max(lo, 0), s1: Math.min(hi, extent) },
    { from: Math.max(lo, extent), to: hi, s0: extent - edge, s1: extent },
  ];
  return spans.filter((sp) => sp.to > sp.from);
}

/** Normalize signed source spans and combine their direction with the requested flips. */
export function normalizeSampledQuad(quad: SampledQuad): SampledQuad {
  const { x, y, width, height } = quad.source;
  if (width >= 0 && height >= 0) return quad;
  return { ...quad,
    source: { x: Math.min(x, x + width), y: Math.min(y, y + height), width: Math.abs(width), height: Math.abs(height) },
    flipX: width < 0 ? !quad.flipX : quad.flipX,
    flipY: height < 0 ? !quad.flipY : quad.flipY,
  };
}

/** One padded raster's origin in the original bitmap, size, and adjusted quad. */
export interface ClampedRasterPlan extends Rect {
  quad: SampledQuad;
}

/** A bounded raster for a crop past the bitmap, with one texel beyond each sample edge for interpolation. */
export function clampedRasterPlan(quad: SampledQuad, bw: number, bh: number): ClampedRasterPlan | null {
  const { source: src } = quad;
  if (!(src.width > 0 && src.height > 0 && bw > 0 && bh > 0)) return null;
  if (src.x >= 0 && src.y >= 0 && src.x + src.width <= bw && src.y + src.height <= bh) return null;
  const x = Math.floor(src.x) - 1;
  const y = Math.floor(src.y) - 1;
  const width = Math.ceil(src.x + src.width) + 1 - x;
  const height = Math.ceil(src.y + src.height) + 1 - y;
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || !(width > 0 && height > 0 &&
    width <= 8192 && height <= 8192 && width * height <= 4096 ** 2)) return null;
  return { x, y, width, height, quad: { ...quad, source: { ...src, x: src.x - x, y: src.y - y } } };
}

/**
 * `quad`, sampling a `bw` by `bh` bitmap, as quads whose sources stay in the bitmap and which together draw what the
 * renderer does by clamping to edge: each part past an edge filled with that edge's texels. `quad` itself, alone,
 * where its source stays in, or has no size to split.
 */
export function clampedPieces(quad: SampledQuad, bw: number, bh: number): SampledQuad[] {
  quad = normalizeSampledQuad(quad);
  const src = quad.source;
  if (!(src.width > 0 && src.height > 0 && bw > 0 && bh > 0)) return [quad];
  if (src.x >= 0 && src.y >= 0 && src.x + src.width <= bw && src.y + src.height <= bh) return [quad];
  const kx = quad.width / src.width;
  const ky = quad.height / src.height;
  return clampedSpans(src.x, src.width, bw).flatMap((xs) => {
    const x = quad.flipX ? quad.x + quad.width - (xs.to - src.x) * kx : quad.x + (xs.from - src.x) * kx;
    return clampedSpans(src.y, src.height, bh).map((ys) => ({
      ...(quad.flipX === undefined ? {} : { flipX: quad.flipX }),
      ...(quad.flipY === undefined ? {} : { flipY: quad.flipY }),
      x, y: quad.flipY ? quad.y + quad.height - (ys.to - src.y) * ky : quad.y + (ys.from - src.y) * ky,
      width: (xs.to - xs.from) * kx, height: (ys.to - ys.from) * ky,
      source: { x: xs.s0, y: ys.s0, width: xs.s1 - xs.s0, height: ys.s1 - ys.s0 },
    }));
  });
}
