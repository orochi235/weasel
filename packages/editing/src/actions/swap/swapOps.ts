import type { ActionDeps, NodeId } from '@weasel-js/routing';
import type { Scene } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import {
  carryPose, documentOf, followerOpsFor, invertPlane, moveEachOps, nodeDescriptors, planeOf, poseDescriptorOf, sameValue,
  scenePoseFrame, translatePoseViaDescriptor,
} from '@weasel-js/core';
import { pageIdOf, planeToPlane } from '@weasel-js/core/engine';
import * as coreOps from '@weasel-js/core/ops';
import { landingDataOps } from '../move/commit/geometryData';
import { riderOps } from '../move/riders';

/** Where a node sits: its parent, its layer, and the sibling it is just below (`null` when it is last). */
interface Place {
  parent: NodeId | null;
  layer: string;
  index: number;
  before: string | null;
}

function placeOf(scene: Scene<unknown, string, unknown>, id: NodeId): Place {
  const node = scene.get(id)!;
  const parent = node.parent ?? null;
  const siblings = parent === null ? scene.roots : scene.childrenOf(parent);
  const index = siblings.indexOf(id);
  return { parent, layer: node.layer, index, before: siblings[index + 1] ?? null };
}

/** The ops that put `id`, now at `from`, into `to`'s parent, layer and sibling slot. */
function landOps(id: NodeId, from: Place, to: Place, label: string): Op[] {
  const ops: Op[] = [];
  let parent = from.parent as string | null;
  if (from.layer !== to.layer) {
    // The scene refuses a layer change on a node whose parent is on another layer.
    if (parent !== null) {
      ops.push(coreOps.reparent({ id, fromParentId: parent, toParentId: null, label, coalesceKey: `reparent:${id}:orphan` }));
      parent = null;
    }
    ops.push(coreOps.setLayer({ id, from: from.layer, to: to.layer, label }));
  }
  ops.push(coreOps.reparent({
    id, fromParentId: parent, toParentId: to.parent, toSlot: { index: to.index, before: to.before }, label,
  }));
  return ops;
}

/** How one swapped root moves: the step in the edited plane, and the place it lands in. */
interface Trade {
  id: NodeId;
  from: Place;
  to: Place;
  dx: number;
  dy: number;
}

/**
 * The ops that make `a` and `b` trade places, for one undo step: each moves onto the other's bounds, carrying
 * what is inside it, and takes the other's parent, layer and place among its siblings. The two are measured where
 * their layers' planes show them, so a swap across parallax layers trades the places seen. Poses are read from the
 * document, so a drag in flight over either one does not count as where it is. `null` when either would land
 * in a singular frame, or past the double range.
 *
 * This is the commit for the `swap` command and for a swap drop; whether the two may trade places is
 * `swappable`'s to say.
 */
export function swapOps(
  scene: Scene<unknown, string, unknown>,
  a: string,
  b: string,
  deps: Pick<ActionDeps, 'poseDescriptor' | 'geometryProjection' | 'view'> = {},
  label = 'Swap',
): Op[] | null {
  const doc = documentOf(scene);
  const ia = a as NodeId;
  const ib = b as NodeId;
  if (doc.get(ia) === undefined || doc.get(ib) === undefined || a === b) return null;
  const frame = scenePoseFrame(doc);
  const descriptorOf = nodeDescriptors(doc, poseDescriptorOf(deps.poseDescriptor));
  const pa = placeOf(doc, ia);
  const pb = placeOf(doc, ib);
  const planeFor = (layer: string) => planeOf(deps.view, layer);
  const seenAt = (id: NodeId, { layer }: Place) =>
    descriptorOf(id).getBounds(carryPose(descriptorOf(id), frame.world(id), invertPlane(planeFor(layer))));
  const from = seenAt(ia, pa);
  const to = seenAt(ib, pb);
  const trades: Trade[] = [
    { id: ia, from: pa, to: pb, dx: to.x - from.x, dy: to.y - from.y },
    { id: ib, from: pb, to: pa, dx: from.x - to.x, dy: from.y - to.y },
  ];
  /** `id`'s world pose once `trade` has moved it, still on its own layer. */
  const movedWorld = (id: NodeId, { dx, dy }: Trade): unknown => {
    const k = planeFor(doc.get(id)!.layer)?.scale ?? { x: 1, y: 1 };
    return translatePoseViaDescriptor(frame.world(id), dx * k.x, dy * k.y, descriptorOf(id));
  };

  const pageOf = (parent: NodeId | null) => (parent === null ? null : pageIdOf(doc, parent));
  const landed = new Map([[a, pageOf(pb.parent)], [b, pageOf(pa.parent)]]);
  const steps = trades.map(({ id, from: { layer }, dx, dy }) => {
    const k = planeFor(layer)?.scale ?? { x: 1, y: 1 };
    return { ids: [id], dx: dx * k.x, dy: dy * k.y };
  });
  const moved = moveEachOps(doc, steps, { poseDescriptor: deps.poseDescriptor, view: deps.view }, label);
  if (moved.length === 0 && steps.some((m) => m.dx !== 0 || m.dy !== 0)) return null;

  const ops: Op[] = [];
  if (pa.parent === pb.parent) {
    const siblings = [...(pa.parent === null ? doc.roots : doc.childrenOf(pa.parent))] as string[];
    siblings[pa.index] = b;
    siblings[pb.index] = a;
    ops.push(coreOps.setChildOrder({ orders: [{ parentId: pa.parent, ids: siblings }], label }));
    if (pa.layer !== pb.layer) {
      ops.push(coreOps.setLayer({ id: a, from: pa.layer, to: pb.layer, label }));
      ops.push(coreOps.setLayer({ id: b, from: pb.layer, to: pa.layer, label }));
    }
  } else {
    ops.push(...landOps(ia, pa, pb, label), ...landOps(ib, pb, pa, label));
  }

  // Each stored pose with the two moved and nothing yet reparented or relayered: what the rest is brought along from.
  const shown = new Map<NodeId, unknown>();
  for (const op of moved) if (op.name === 'transform') shown.set((op.args as { id: NodeId }).id, (op.args as { to: unknown }).to);
  // Where the two land, and what is written of that: a derived pose is not stored, so its authored one moves instead.
  const roots: Op[] = [];
  const stored: Op[] = [];
  for (const trade of trades) {
    const { id } = trade;
    const node = doc.get(id)!;
    const world = movedWorld(id, trade);
    // What moved a derived node is the pose it was authored at, not the one it is shown at.
    const here = (node.derivePose === undefined ? shown.get(id) : undefined) ?? frame.localUnder(trade.from.parent, world);
    const across = planeToPlane(planeFor(trade.from.layer), planeFor(trade.to.layer));
    const there = across === null && trade.from.parent === trade.to.parent ? here
      : frame.localUnder(trade.to.parent, carryPose(descriptorOf(id), world, across));
    if (here === null || there === null) return null;
    roots.push(coreOps.setPose<unknown>({ id, from: node.pose, to: there, label }));
    if (node.derivePose === undefined) stored.push(roots.at(-1)!);
    else if (shown.has(id)) stored.push(coreOps.setPose<unknown>({ id, from: node.pose, to: shown.get(id), label }));
    shown.set(id, here);
  }
  // A follower inside either that the swap sends to another page leaves it; its own move writes it.
  const followers = followerOpsFor(doc, landed, label, (id, root) => movedWorld(id, trades.find((t) => t.id === root)!));
  if (followers === null) return null;
  const riders = riderOps({ scene: doc, descriptorOf, shown: (id) => shown.get(id), view: deps.view, label }, [...ops, ...roots, ...followers]);
  if (riders === null) return null;
  const written = stored.filter((op) => {
    const { from: was, to: will } = op.args as { from: unknown; to: unknown };
    return !sameValue(was, will);
  });
  ops.push(...written, ...followers, ...riders);
  return [...ops, ...landingDataOps({ scene: doc, descriptorOf, geometryProjection: deps.geometryProjection }, ops, label)];
}
