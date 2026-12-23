/**
 * The corners an offset outline would hold as corners: each of the source's,
 * moved to where its offset edges meet and resized so its cut keeps the
 * same center.
 */
import type { Path, PolygonPath } from '../path';
import { pathContainsPoint } from '../pathHitTest';
import { boundsOfPath } from './bounds';
import { PathBuilder } from './builder';
import type { CornerTrace } from './cornerRestore';
import { filledSideAt } from './contourSides';
import { cornerShapeK, type CornerShape } from './cornerShape';
import { withCorner, withoutCorners } from './cornerSpec';
import { cornerCuts } from './corners';

/**
 * Where the corners of `path` would sit on its outline grown by `distance`
 * (shrunk by a negative one), for `restoreCorners` to look for. A corner
 * moves with its edges and keeps its center, so its setback changes by
 * `distance / tan(half the corner's angle)`, and a bevel's moves its chord by
 * `distance` with them: a round corner at a right angle
 * grows its radius by exactly `distance`, and is then exactly what the offset
 * draws. A shape whose offset is no longer that shape, or a corner between
 * curved edges, draws differently from its trace, so `restoreCorners` leaves
 * it expanded. A corner shrunk to nothing has no trace. An open subpath counts as
 * closed, as an offset outline closes it.
 */
export function offsetCornerTraces(path: Path, distance: number): CornerTrace[] {
  if (path.kind !== 'polygon' || distance === 0) return [];
  // The outline with every corner sharp: the wedge just inside a sharp
  // corner is filled exactly when the corner turns toward the fill, whatever
  // shape its cut would draw there. Every subpath counts as closed, as offsetting closes it.
  const sharp: PolygonPath = { ...withoutCorners(path), openFill: 'close' };
  const box = boundsOfPath(sharp);
  const extent = Math.max(Math.abs(box.x), Math.abs(box.y), Math.abs(box.x + box.width), Math.abs(box.y + box.height));
  const out: CornerTrace[] = [];
  for (const cut of cornerCuts(path)) {
    const { anchor: v, spec } = cut;
    const inLen = Math.hypot(cut.start.x - v.x, cut.start.y - v.y);
    const outLen = Math.hypot(cut.end.x - v.x, cut.end.y - v.y);
    if (inLen === 0 || outLen === 0) continue;
    const din = { x: (cut.start.x - v.x) / inLen, y: (cut.start.y - v.y) / inLen };
    const dout = { x: (cut.end.x - v.x) / outLen, y: (cut.end.y - v.y) / outLen };
    const bx = din.x + dout.x, by = din.y + dout.y;
    const bl = Math.hypot(bx, by);
    if (bl < 1e-9) continue;
    const b = { x: bx / bl, y: by / bl };
    const half = Math.acos(Math.max(-1, Math.min(1, din.x * b.x + din.y * b.y)));
    const filled = (d: number) => pathContainsPoint(sharp, v.x + b.x * d, v.y + b.y * d);
    const sign = filledSideAt(filled, Math.min(inLen, outLen) * 0.01, extent);
    if (sign === null) continue;
    // The drawn cut, which `contourCuts` may have clamped below `spec.radius` to fit short edges.
    const radius = Math.min(inLen, outLen) + setbackGrowth(spec.shape, half, sign * distance);
    if (!(radius > 0)) continue;
    const at = { x: v.x - (b.x * sign * distance) / Math.sin(half), y: v.y - (b.y * sign * distance) / Math.sin(half) };
    const reach = radius * 2 + 1;
    const wedge = new PathBuilder()
      .moveTo(at.x + din.x * reach, at.y + din.y * reach)
      .lineTo(at.x, at.y)
      .lineTo(at.x + dout.x * reach, at.y + dout.y * reach)
      .build();
    const [moved] = cornerCuts(withCorner(wedge, 1, { shape: spec.shape, radius }));
    if (moved) out.push({ anchor: at, spec: moved.spec, start: moved.start, end: moved.end, pieces: moved.pieces });
  }
  return out;
}

/** How far a corner's setback grows when its edges move `d` outward, the corner spanning `2 * half`. A cut that
 *  keeps its center grows by `d / tan(half)`; a bevel's chord instead moves `d` outward with the edges, as an offset
 *  line does. */
function setbackGrowth(shape: CornerShape, half: number, d: number): number {
  if (cornerShapeK(shape) === 0) return (d * (1 - Math.sin(half))) / (Math.sin(half) * Math.cos(half));
  return d / Math.tan(half);
}
