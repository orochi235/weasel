/**
 * How a node's outline edge, built once, follows the node when it moves: the map taking the
 * outline the edge was built from onto the one it is drawn at now, when one map does.
 */
import { identity, invert, isPathMove, multiply, pathMapFor, poseFrameOf, rectToRect, type Affine } from '@weasel-js/geom';
import type { InkReach } from './inkReach';

/** What says where an outline lies: the part of an ink reach a carried edge reads. */
type Placed = Pick<InkReach, 'silhouette' | 'derived' | 'pose'>;

/** Whether `a` and `b` are one outline in one place, with a stroke along it built in one frame. A derived path
 *  is put in world anew every read, so its silhouette is told by the path and the frame it is turned by. */
export function sameOutline(a: Placed, b: Placed): boolean {
  if (!a.derived || !b.derived) return a.silhouette === b.silhouette;
  return a.derived.path === b.derived.path
    && sameFrame(a.derived.framePose, b.derived.framePose) && sameLinear(a.pose, b.pose);
}

/**
 * The map carrying an edge built for `from` onto `to`, or `null` when the edge must be rebuilt. A move
 * carries it exactly, so it holds after the move lands. While `inFlight`, any map one outline makes of
 * the other carries it, since rebuilding every frame of a gesture is what a preview cannot afford; where
 * no one map does, as when corners keep their radius, a box pose's preview stretches its edge.
 */
export function edgeCarryFor(from: Placed, to: Placed, inFlight: boolean): Affine | null {
  if (!inFlight && !sameLinear(from.pose, to.pose)) return null;
  const m = pathMapFor(from.silhouette, to.silhouette);
  if (m && (inFlight || isPathMove(m))) return m;
  // A derived path lies where its sources put it, which its own pose's box does not say.
  return inFlight && !from.derived && !to.derived ? boxMove(from.pose, to.pose) : null;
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

function sameLinear(a: unknown, b: unknown): boolean {
  const p = poseFrameOf(a) ?? identity(), q = poseFrameOf(b) ?? identity();
  return p[0] === q[0] && p[1] === q[1] && p[2] === q[2] && p[3] === q[3];
}

function sameFrame(a: unknown, b: unknown): boolean {
  const p = poseFrameOf(a) ?? identity(), q = poseFrameOf(b) ?? identity();
  return p.every((v, i) => v === q[i]);
}
