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
import type { RowBox } from './body';
import { rowSlot } from './bodyStack';
import { AUTO_LAYOUT_FRAME, type LayoutFrame } from './layoutFrame';
import type { Bounds } from './outline';
import { portsOf } from './ports';
import { recordedLayout } from './recordedLayout';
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
    const boxes = recordedLayout(trait, { x: 0, y: 0, width: after.width, height: after.height });
    const labelAt = portLabelMoves(trait, before, after, boxes);
    for (const child of sc.childrenOf(id as never)) {
      const c = sc.get(child)!;
      const data = c.data as { bodyRow?: unknown; bodyAside?: unknown; bodyPort?: unknown } | null;
      const at = c.pose as Bounds;
      if (typeof data?.bodyPort === 'string') {
        const pose = labelAt(data.bodyPort, at);
        if (pose !== null) out.push({ id: child as string, pose });
        continue;
      }
      const pose = bodyRowPose(data, at, boxes);
      if (pose !== null) out.push({ id: child as string, pose });
    }
  }
  return out;
}

/** A body follower's pose in its parent's frame, from the row it occupies. */
export function bodyRowPose(
  data: { bodyRow?: unknown; bodyAside?: unknown } | null | undefined, at: Bounds, boxes: readonly RowBox[] | null,
): Bounds | null {
  const row = typeof data?.bodyRow === 'number' ? boxes?.[data.bodyRow] : undefined;
  const box = data?.bodyAside === true ? row?.aside : row;
  return box === undefined ? null : { ...at, x: box.x, y: box.y, width: box.width, height: box.height };
}

/** Where port `port`'s label, now at `at`, goes in the body's own frame when the body goes from `before`'s size to
 *  `after`'s, its rows then at `rows`: against its edge of its slot for a row port, else as far as its port moves. */
function portLabelMoves(trait: DiagramNode, before: Bounds, after: Bounds, rows: readonly RowBox[] | null): (port: string, at: Bounds) => Bounds | null {
  const read = { read: () => trait };
  const local = (b: Bounds) => portsOf({ id: '', kind: 'group', data: null }, { x: 0, y: 0, width: b.width, height: b.height }, read);
  const points = (b: Bounds) => new Map(local(b).map((p) => [p.id, p.point]));
  const was = points(before);
  const now = points(after);
  return (port, at) => {
    const spec = trait.ports?.find((p) => p.id === port);
    const row = spec?.row === undefined ? undefined : rows?.[spec.row.index];
    if (spec?.row !== undefined && row !== undefined) {
      return { ...at, x: spec.at.u === 0 ? row.x : row.x + row.width - at.width, ...rowSlot(row, spec.row.slot, spec.row.slots) };
    }
    const from = was.get(port);
    const to = now.get(port);
    return from === undefined || to === undefined ? null : { ...at, x: at.x + to.x - from.x, y: at.y + to.y - from.y };
  };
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
