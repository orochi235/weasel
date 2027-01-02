/**
 * Waypoints ride along with a move: when a whole-node transform carries both
 * ends of an edge by the same offset, the edge's waypoints go with them.
 * Otherwise they stay put — a route the author placed is not bent by moving
 * one end.
 */
import {
  writtenBy,
  type Scene,
  type TransformFollower,
  type TransformPreviewNode,
  type AnyScene,
} from '@weasel-js/core';
import type { Point as Vec2 } from '@weasel-js/geom';
import { diagramEdgeOf, samePoints, type DiagramEdge } from './edgeTrait';
import { AUTO_LAYOUT_FRAME, type LayoutFrame } from './layoutFrame';
import { worldWith } from './worldWith';
import * as coreOps from '@weasel-js/core/ops';

const EPS = 1e-6;

/** The offset carrying `before` to `after`, read off their boxes on the plane. */
function offsetOf(plane: LayoutFrame<unknown>, before: unknown, after: unknown): Vec2 {
  const a = plane.box(before);
  const b = plane.box(after);
  return { x: b.x - a.x, y: b.y - a.y };
}

/** `edge` with its waypoints moved by `d`, and layout's mark moved with them while layout still owns them. */
function carried(edge: DiagramEdge, d: Vec2): DiagramEdge {
  const move = (points: readonly Vec2[]) => points.map((p) => ({ x: p.x + d.x, y: p.y + d.y }));
  const waypoints = move(edge.waypoints ?? []);
  const owned = edge.laidOut !== undefined && samePoints(edge.waypoints ?? [], edge.laidOut);
  return { ...edge, waypoints, ...(owned ? { laidOut: waypoints } : {}) };
}

/** Each edge whose two ends `frame` moves by one offset, with its data as
 *  that offset leaves it, but for a locked edge, whose route stays put.
 *  `frame` holds the poses the transform gives the nodes it moves, and
 *  `parents` the parent each of those poses is stored under, where the transform changes it. */
function followers(
  sc: AnyScene, plane: LayoutFrame<unknown>, frame: ReadonlyMap<string, unknown>, parents?: ReadonlyMap<string, string | null>,
): TransformPreviewNode[] {
  const out: TransformPreviewNode[] = [];
  const before = worldWith(sc);
  const after = worldWith(sc, frame, parents);
  for (const node of sc.renderOrderNodes()) {
    const edge = diagramEdgeOf(node);
    const ends = node.dependsOn;
    if (edge === null || (edge.waypoints ?? []).length === 0 || !Array.isArray(ends) || ends.length !== 2) continue;
    if (sc.get(ends[0]!) === undefined || sc.get(ends[1]!) === undefined || sc.isLocked(node.id)) continue;
    const d = offsetOf(plane, before(ends[0]!), after(ends[0]!));
    const e = offsetOf(plane, before(ends[1]!), after(ends[1]!));
    if (Math.abs(d.x - e.x) > EPS || Math.abs(d.y - e.y) > EPS || (d.x === 0 && d.y === 0)) continue;
    const data = node.data as Record<string, unknown>;
    out.push({ id: node.id, data: { ...data, diagram: carried(edge, d) } });
  }
  return out;
}

/** The poses `ops` change, by node id, and the parent each is stored under once they have applied: a node written
 *  under a new parent moves though its pose is the object it had, since that pose is now in another frame. */
export function movedBy(
  sc: AnyScene, ops: Parameters<TransformFollower['finish']>[0],
): { poses: Map<string, unknown>; parents: Map<string, string | null> } | null {
  const written = writtenBy(sc, ops);
  if (written === null) return null;
  const poses = new Map<string, unknown>();
  const parents = new Map<string, string | null>();
  for (const [id, w] of written) {
    const had = sc.get(id as never);
    if (w.pose === had?.pose && w.parent === (had?.parent ?? null)) continue;
    poses.set(id, w.pose);
    parents.set(id, w.parent);
  }
  return { poses, parents };
}

/**
 * The transform follower that carries waypoints along with a move, for the
 * `transformFollowers` dep (`useTransformFollower`). `plane` reads a pose's box,
 * the plane the waypoints are on; default {@link AUTO_LAYOUT_FRAME}.
 */
export function waypointFollower<TPose>(
  scene: Scene<unknown, string, TPose>,
  plane: LayoutFrame<TPose> = AUTO_LAYOUT_FRAME as LayoutFrame<TPose>,
): TransformFollower {
  const sc = scene as unknown as AnyScene;
  const geo = plane as LayoutFrame<unknown>;
  return {
    preview: (frame) => (frame.size === 0 ? [] : followers(sc, geo, frame)),
    finish(ops, label) {
      const moved = movedBy(sc, ops);
      if (moved === null || moved.poses.size === 0) return [...ops];
      const changes = followers(sc, geo, moved.poses, moved.parents).map((c) => coreOps.setData({
        id: c.id, from: sc.get(c.id as never)!.data, to: c.data, label,
      }));
      return [...ops, ...changes];
    },
  };
}
