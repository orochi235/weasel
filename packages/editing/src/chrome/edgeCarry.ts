/**
 * How a node's outline edge, built once, follows the node when it moves: the map taking the
 * outline the edge was built from onto the one it is drawn at now, when one map does.
 */
import { identity, invert, isPathMove, multiply, pathMapFor, poseFrameOf, rectToRect, type Affine, type Path } from '@weasel-js/geom';

/**
 * The map carrying an edge built for `from` (at pose `fromPose`) onto `to` (at `toPose`), or `null`
 * when the edge must be rebuilt. A move carries it exactly, so it holds after the move lands. While
 * `inFlight`, any map one outline makes of the other carries it, as a box pose's preview stretches
 * its edge, since rebuilding every frame of a gesture is what a preview cannot afford.
 */
export function edgeCarryFor(from: Path, fromPose: unknown, to: Path, toPose: unknown, inFlight: boolean): Affine | null {
  if (inFlight) {
    const box = boxMove(fromPose, toPose);
    if (box) return box;
  } else if (!sameLinear(poseFrameOf(fromPose), poseFrameOf(toPose))) return null;
  const m = pathMapFor(from, to);
  return m && (inFlight || isPathMove(m)) ? m : null;
}

/** The map taking a box pose's drawing onto another box pose's, or `null` when either is not a box. */
function boxMove(from: unknown, to: unknown): Affine | null {
  const a = from as { x?: number; y?: number; width?: number; height?: number } | null;
  const b = to as { x?: number; y?: number; width?: number; height?: number } | null;
  if (a?.x == null || a.y == null || a.width == null || a.height == null) return null;
  if (b?.x == null || b.y == null || b.width == null || b.height == null) return null;
  const unframe = invert(poseFrameOf(from) ?? identity());
  if (!unframe) return null;
  const box = rectToRect(a.x, a.y, a.width, a.height, b.x, b.y, b.width, b.height);
  return multiply(poseFrameOf(to) ?? identity(), multiply(box, unframe));
}

function sameLinear(a: Affine | null, b: Affine | null): boolean {
  const p = a ?? identity(), q = b ?? identity();
  return p[0] === q[0] && p[1] === q[1] && p[2] === q[2] && p[3] === q[3];
}
