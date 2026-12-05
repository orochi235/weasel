/**
 * Ergonomic builders for tiny shape paths used by chrome / overlays / markers.
 * They all return `PolygonPath`.
 *
 * Not appropriate for *user-drawn* shapes (those have a pose and live in the
 * scene).
 */

import { rectToContour } from '../box';
import { PATH_L, PATH_M, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import { polygonPathFrom } from './pathOrigin';

/**
 * N-segment polygon approximation of a circle. Default 32 segments → max
 * radial deviation of ≈0.005·r (≈0.05 px at r=10). Bump higher for large
 * filled circles where the facets become visible. Throws a `RangeError` for
 * `segments` that is not a whole number of at least 3.
 */
export function circlePath(cx: number, cy: number, r: number, segments = 32): PolygonPath {
  wholeAtLeast('circlePath', 'segments', segments, 3);
  const cmds = new Uint8Array(segments + 1);
  const coords = new Float64Array(segments * 2);
  cmds[0] = PATH_M;
  coords[0] = cx + r;
  coords[1] = cy;
  for (let i = 1; i < segments; i++) {
    cmds[i] = PATH_L;
    const theta = (i / segments) * Math.PI * 2;
    coords[i * 2] = cx + r * Math.cos(theta);
    coords[i * 2 + 1] = cy + r * Math.sin(theta);
  }
  cmds[segments] = PATH_Z;
  return polygonPathFrom(cmds, coords, 'nonzero');
}

/** Axis-aligned square centred at (cx, cy) with side length `size`. */
export function squarePath(cx: number, cy: number, size: number): PolygonPath {
  const half = size / 2;
  const x0 = cx - half, y0 = cy - half;
  const x1 = cx + half, y1 = cy + half;
  return polygonPathFrom([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z], [x0, y0, x1, y0, x1, y1, x0, y1], 'nonzero');
}

/** Axis-aligned rectangle. Top-left at (x, y), width/height as given. */
export function rectMarkerPath(x: number, y: number, width: number, height: number): PolygonPath {
  return polygonPathFrom([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z], rectToContour(x, y, width, height), 'nonzero');
}

/**
 * Axis-aligned rounded rectangle. Top-left at (x, y); `r` is clamped to half
 * the shorter side, and a `NaN` one draws a plain rectangle. Each corner is `cornerSamples` line segments — the
 * default 8 gives the same angular resolution as `circlePath`'s 32. Throws a
 * `RangeError` for `cornerSamples` that is not a whole number of at least 1.
 */
export function roundRectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  r: number,
  cornerSamples = 8,
): PolygonPath {
  wholeAtLeast('roundRectPath', 'cornerSamples', cornerSamples, 1);
  const radius = Math.max(0, Math.min(r, Math.min(width, height) / 2));
  if (!(radius > 0)) return rectMarkerPath(x, y, width, height);

  const HALF_PI = Math.PI / 2;
  // Corner centers paired with the arc's start angle, walked clockwise in
  // screen space from the top-left.
  const corners: Array<[number, number, number]> = [
    [x + radius, y + radius, Math.PI],
    [x + width - radius, y + radius, -HALF_PI],
    [x + width - radius, y + height - radius, 0],
    [x + radius, y + height - radius, HALF_PI],
  ];

  // A corner whose run in from the previous corner has no length starts where
  // that corner ended, so its first sample is dropped (pill and circle shapes).
  const flatTop = width - 2 * radius > 0;
  const flatSide = height - 2 * radius > 0;
  const skipFirst = [!flatSide, !flatTop, !flatSide, !flatTop];
  const count = corners.length * (cornerSamples + 1) - skipFirst.filter(Boolean).length;
  const cmds = new Uint8Array(count + 1);
  const coords = new Float64Array(count * 2);
  let i = 0;
  corners.forEach(([cx, cy, start], c) => {
    for (let s = skipFirst[c] ? 1 : 0; s <= cornerSamples; s++) {
      const theta = start + (s / cornerSamples) * HALF_PI;
      cmds[i] = i === 0 ? PATH_M : PATH_L;
      coords[i * 2] = cx + radius * Math.cos(theta);
      coords[i * 2 + 1] = cy + radius * Math.sin(theta);
      i++;
    }
  });
  cmds[count] = PATH_Z;
  return withoutRepeats(polygonPathFrom(cmds, coords, 'nonzero'));
}

/** `path`, one closed contour of `M`, `L`s and a `Z`, less each vertex its stored coordinates repeat: a straight run
 *  long enough in doubles can round to none in the path's float32 coordinates. */
function withoutRepeats(path: PolygonPath): PolygonPath {
  const { coords } = path;
  const n = coords.length / 2;
  const kept: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = coords[i * 2]!, y = coords[i * 2 + 1]!;
    const last = kept.length - 2;
    if (last >= 0 && kept[last] === x && kept[last + 1] === y) continue;
    if (i === n - 1 && kept[0] === x && kept[1] === y) continue;
    kept.push(x, y);
  }
  if (kept.length === coords.length) return path;
  const commands = new Uint8Array(kept.length / 2 + 1).fill(PATH_L);
  commands[0] = PATH_M;
  commands[commands.length - 1] = PATH_Z;
  return { ...path, commands, coords: Float32Array.from(kept) };
}

function wholeAtLeast(fn: string, name: string, n: number, min: number): void {
  if (!Number.isInteger(n) || n < min) throw new RangeError(`${fn}: ${name} must be a whole number of at least ${min}, got ${n}`);
}
