import type { PolygonPath } from './path';
import { regionSubpaths } from './pathSubpaths';
import { pointOnSegment, segmentsCross } from './polyline';

/** Whether any flattened contour enclosing a path's fill crosses itself. */
export function hasCrossingContour(path: PolygonPath): boolean {
  return regionSubpaths(path, {}).closed.some(crosses);
}

function directionHalf(dx: number, dy: number): boolean {
  return dy > 0 || (dy === 0 && dx >= 0);
}

/** Consistent turns and one revolution distinguish a convex contour from a star. */
function strictlyConvex(p: readonly number[], length: number): boolean {
  let dx = p[0]! - p[length - 2]!;
  let dy = p[1]! - p[length - 1]!;
  let turns = 0;
  let winding = 0;
  for (let i = 0; i < length; i += 2) {
    const j = (i + 2) % length;
    const x = p[j]! - p[i]!;
    const y = p[j + 1]! - p[i + 1]!;
    const turn = Math.sign(dx * y - dy * x);
    if (turn === 0 || (winding !== 0 && turn !== winding)) return false;
    winding = turn;
    if (directionHalf(dx, dy) !== directionHalf(x, y)) turns++;
    dx = x;
    dy = y;
  }
  return turns === 2;
}

function enclosesArea(p: readonly number[], length: number): boolean {
  const x = p[0]!, y = p[1]!;
  let b = 2;
  while (b < length && p[b] === x && p[b + 1] === y) b += 2;
  if (b === length) return false;
  const dx = p[b]! - x, dy = p[b + 1]! - y;
  for (let c = b + 2; c < length; c += 2) {
    if (dx * (p[c + 1]! - y) !== dy * (p[c]! - x)) return true;
  }
  return false;
}

function crosses(p: readonly number[]): boolean {
  let length = p.length;
  while (length > 2 && p[length - 2] === p[0] && p[length - 1] === p[1]) length -= 2;
  if (length < 8 || strictlyConvex(p, length) || !enclosesArea(p, length)) return false;
  for (let a = 0; a < length; a += 2) {
    const b = (a + 2) % length;
    const ax = p[a]!, ay = p[a + 1]!, bx = p[b]!, by = p[b + 1]!;
    if (ax === bx && ay === by) continue;
    for (let c = a + 4; c < length; c += 2) {
      const d = (c + 2) % length;
      if (d === a) continue;
      const cx = p[c]!, cy = p[c + 1]!, dx = p[d]!, dy = p[d + 1]!;
      if (cx === dx && cy === dy) continue;
      if (segmentsCross(ax, ay, bx, by, cx, cy, dx, dy)
        || pointOnSegment(cx, cy, ax, ay, bx, by) || pointOnSegment(dx, dy, ax, ay, bx, by)
        || pointOnSegment(ax, ay, cx, cy, dx, dy) || pointOnSegment(bx, by, cx, cy, dx, dy)) return true;
    }
  }
  return false;
}
