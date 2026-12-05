/**
 * Roughen a path: every point of its outline moved by a random offset, after
 * evenly spaced points are added to each segment. The offsets come from a
 * seed, so the same path and options always roughen the same way.
 */
import type { Path } from '../path';
import { countParam, dotOf, mapContours, polylineContour, sampleContour } from './contourSamples';

/** How a path is roughened. */
export interface RoughenPathOptions {
  /** The largest offset on each axis, in the path's units. */
  size: number;
  /** Points added to each segment before roughening. Default 4. */
  detail?: number;
  /** Picks the offsets; every distinct number, fractions included, picks its own. Default 0. */
  seed?: number;
}

const seedBits = new DataView(new ArrayBuffer(8));

/** `seed` as the words the offsets are hashed from: an integer seed's own int32 alone, as it has always been, and a
 *  fractional or large seed's two 32-bit halves and a tag, so it can never hash as any integer seed does. */
function seedKey(seed: number): readonly number[] {
  if ((seed | 0) === seed) return [seed | 0];
  seedBits.setFloat64(0, seed);
  return [seedBits.getInt32(0), seedBits.getInt32(4), 0x5eed];
}

/** A number in `[0, 1)` from a seed's key and two indices: the same three always give the same one. */
function hash01(key: readonly number[], i: number, k: number): number {
  let h = Math.imul(key[0]! ^ 0x2545f491, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca77) ^ Math.imul(k + 1, 0xc2b2ae3d);
  for (let w = 1; w < key.length; w++) h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) ^ Math.imul(key[w]! ^ 0x6a09e667, 0xbb67ae85);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * `path` with each point of its outline, anchors and the `detail` points added
 * between them, moved by up to `size` on each axis, joined by straight
 * segments. A dot, segments of no length, moves as one point and stays a
 * dot. A subpath with no segment, a lone `M`, stays as it is. A `size`
 * of zero or less answers `path` itself.
 */
export function roughenPath(path: Path, opts: RoughenPathOptions): Path {
  const { size, seed = 0 } = opts;
  if (!(size > 0 && Number.isFinite(size))) return path;
  const pieces = countParam(opts.detail, 4) + 1;
  const key = seedKey(seed);
  return mapContours(path, (contour, r) => {
    // A dot is one point of outline, so it takes one offset and stays a dot.
    const dot = dotOf(contour);
    const points = dot ? [dot] : sampleContour(contour, pieces).map(({ at }) => at);
    return polylineContour(points.map((at, i) => ({
      x: at.x + (hash01(key, i, 2 * r) * 2 - 1) * size,
      y: at.y + (hash01(key, i, 2 * r + 1) * 2 - 1) * size,
    })), contour.closed);
  });
}
