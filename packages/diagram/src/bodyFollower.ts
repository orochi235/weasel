/**
 * A resized body's rows go with it: a whole-node transform that changes a
 * built body's size stacks its rows again inside the new box, the way
 * `layoutBody` would, from the row heights its trait records, and moves each
 * port label (`bodyPort`) with its port.
 */
import {
  type Scene,
  type TransformFollower,
  type TransformPreviewNode,
  type AnyScene,
} from '@weasel-js/core';
import type { Vec2 } from '@weasel-js/core/math';
import { recordedLayout } from './bodyRelayout';
import { AUTO_LAYOUT_FRAME, type LayoutFrame } from './layoutFrame';
import type { Bounds } from './outline';
import { portsOf } from './ports';
import { diagramNodeOf } from './trait';
import type { DiagramNode } from './types';
import { movedBy } from './waypointFollower';
import * as coreOps from '@weasel-js/core/ops';

/** Each row node of every body `frame` resizes, at the pose the new size puts it in, and each port
 *  label moved as far as its port. Rows and labels are stored in the body's own frame. */
function restacked(sc: AnyScene, plane: LayoutFrame<unknown>, frame: ReadonlyMap<string, unknown>): TransformPreviewNode[] {
  const out: TransformPreviewNode[] = [];
  for (const [id, pose] of frame) {
    const node = sc.get(id as never);
    const trait = node === undefined ? null : diagramNodeOf(node);
    if (node === undefined || trait === null || trait.outline === undefined) continue;
    const before = plane.box(node.pose);
    const after = plane.box(pose);
    if (before.width === after.width && before.height === after.height) continue;
    const boxes = trait.body === undefined ? null : recordedLayout(trait, { x: 0, y: 0, width: after.width, height: after.height });
    const ports = portShifts(trait, before, after);
    for (const child of sc.childrenOf(id as never)) {
      const c = sc.get(child)!;
      const data = c.data as { bodyRow?: unknown; bodyAside?: unknown; bodyPort?: unknown } | null;
      const at = c.pose as Bounds;
      const shift = typeof data?.bodyPort === 'string' ? ports.get(data.bodyPort) : undefined;
      if (shift !== undefined) {
        out.push({ id: child as string, pose: { ...at, x: at.x + shift.x, y: at.y + shift.y } });
        continue;
      }
      const row = boxes !== null && typeof data?.bodyRow === 'number' ? boxes[data.bodyRow] : undefined;
      const box = data?.bodyAside === true ? row?.aside : row;
      if (box !== undefined) out.push({ id: child as string, pose: { ...at, x: box.x, y: box.y, width: box.width, height: box.height } });
    }
  }
  return out;
}

/** How far each of `trait`'s ports moves, in the body's own frame, when the body goes from `before`'s size to `after`'s. */
function portShifts(trait: DiagramNode, before: Bounds, after: Bounds): Map<string, Vec2> {
  const read = { read: () => trait };
  const local = (b: Bounds) => portsOf({ id: '', kind: 'group', data: null }, { x: 0, y: 0, width: b.width, height: b.height }, read);
  const was = new Map(local(before).map((p) => [p.id, p.point]));
  const out = new Map<string, Vec2>();
  for (const p of local(after)) {
    const from = was.get(p.id);
    if (from !== undefined) out.set(p.id, { x: p.point.x - from.x, y: p.point.y - from.y });
  }
  return out;
}

/**
 * The transform follower that lays a resized body's rows out again, for the
 * `transformFollowers` dep (`useTransformFollower`). A body saved before its
 * row heights were recorded is left as it is. `plane` reads a pose's box;
 * default {@link AUTO_LAYOUT_FRAME}.
 */
export function bodyFollower<TPose>(
  scene: Scene<unknown, string, TPose>,
  plane: LayoutFrame<TPose> = AUTO_LAYOUT_FRAME as LayoutFrame<TPose>,
): TransformFollower {
  const sc = scene as unknown as AnyScene;
  const geo = plane as LayoutFrame<unknown>;
  return {
    preview: (frame) => restacked(sc, geo, frame),
    finish(ops, label) {
      const moved = movedBy(sc, ops)?.poses;
      if (moved === undefined || moved.size === 0) return [...ops];
      const rows = restacked(sc, geo, moved).map((r) => coreOps.setPose({ id: r.id, from: sc.get(r.id as never)!.pose, to: r.pose, label }));
      return [...ops, ...rows];
    },
  };
}
