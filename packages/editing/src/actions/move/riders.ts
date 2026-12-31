import type { Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { carryPose, invertPlane, planeOf, sameValue } from '@weasel-js/core';
import {
  composesFrames, composeWorldPose, frameAtOrAbove, planeToPlane, rebaseLocalPose, sceneViewPoseAdapter,
  type PlaneMap, type PoseAdapter, type PoseDescriptor,
} from '@weasel-js/core/engine';
import * as coreOps from '@weasel-js/core/ops';
import { movedAlong, near } from './along';

/** What the rider pass reads of a commit. */
export interface RidersInput {
  scene: Scene<unknown, string, unknown>;
  /** Each node's own descriptor, the one its pose is measured and moved by. */
  descriptorOf: (id: NodeId) => PoseDescriptor<unknown>;
  /** The stored pose a drag shows `id` at as it lands; undefined for a node the drag does not move, which is shown
   *  where the document has it. */
  shown: (id: NodeId) => unknown;
  /** The view whose `planeOf` maps each layer. */
  view: unknown;
  label: string;
}

/** A node the batch writes, which what is under it moves with. */
interface Landing {
  readonly id: NodeId;
  /** Its stored pose as shown, and as the batch leaves it. */
  readonly from: unknown;
  readonly to: unknown;
}

/** Where every node stands, and on which layer, once `ops` apply. */
interface After {
  readonly written: ReadonlyMap<NodeId, unknown>;
  /** The parent of each node `ops` re-parent. */
  readonly parents: ReadonlyMap<NodeId, NodeId | null>;
  readonly parentOf: (id: NodeId) => NodeId | null;
  readonly layerOf: (id: NodeId) => string;
}

export function afterOps(scene: RidersInput['scene'], ops: readonly Op[]): After {
  const written = new Map<NodeId, unknown>();
  const parents = new Map<NodeId, NodeId | null>();
  const layers = new Map<NodeId, string>();
  for (const op of ops) {
    const a = op.args as { id: NodeId; to?: unknown; toParentId?: NodeId | null } | undefined;
    if (op.name === 'transform') written.set(a!.id, a!.to);
    else if (op.name === 'reparent' && a!.toParentId !== undefined) parents.set(a!.id, a!.toParentId);
    else if (op.name === 'setLayer') layers.set(a!.id, a!.to as string);
  }
  const parentOf = (id: NodeId): NodeId | null => (parents.has(id) ? parents.get(id)! : scene.get(id)?.parent ?? null);
  // A node put on another layer takes everything under it along.
  const layerOf = (id: NodeId): string => {
    for (let at: NodeId | null = layers.size === 0 ? null : id; at !== null; at = parentOf(at)) {
      const to = layers.get(at);
      if (to !== undefined) return to;
    }
    return scene.get(id)!.layer;
  };
  return { written, parents, parentOf, layerOf };
}

/** A node's planes, before the batch and after it. */
interface Planes {
  readonly before: PlaneMap | null;
  readonly after: PlaneMap | null;
}

const samePlane = (a: PlaneMap | null, b: PlaneMap | null): boolean => planeToPlane(a, b) === null;
const samePlanes = (a: Planes, b: Planes): boolean => samePlane(a.before, b.before) && samePlane(a.after, b.after);

/**
 * The ops that bring along what sits under each node `ops` write, or `null` when one of them would land where no
 * stored pose shows it. `ops` say where a root lands: the drag's own place, a layout's slot, or a page's. What is
 * under it keeps its place on it as it was shown, in the plane its own layer is seen through, so a drop that leaves
 * the root where it was shown leaves all of it there. A rider stored in a frame that moves rides that frame, and is
 * written only for how far a glide it was caught in had left it from the document, or when its layer or its frame's
 * now has another plane. A node `ops` already write is left to them, and leads what is under it.
 */
export function riderOps(input: RidersInput, ops: readonly Op[]): Op[] | null {
  const { scene, descriptorOf, label, view } = input;
  const pc = scene.composition;
  const { written, parentOf, layerOf } = afterOps(scene, ops);
  if (written.size === 0) return [];
  const base = sceneViewPoseAdapter(scene);
  const shownStored = (id: NodeId): unknown => input.shown(id) ?? base.getPose(id);
  const before: PoseAdapter<unknown> = { ...base, getPose: (id) => shownStored(id as NodeId) };
  // Read as riders are decided, a frame ahead of what is under it.
  const stored = new Map(written);
  const after: PoseAdapter<unknown> = {
    ...base,
    getPose: (id) => (stored.has(id as NodeId) ? stored.get(id as NodeId) : base.getPose(id)),
    getParent: (id) => parentOf(id as NodeId),
  };
  const planesOf = (id: NodeId): Planes =>
    ({ before: planeOf(view, scene.get(id)!.layer), after: planeOf(view, layerOf(id)) });
  // Frames whose stored numbers mean after the batch what they meant before it, so what they hold is not rewritten.
  const steady = new Set<NodeId>();
  const out: Op[] = [];

  /** The stored pose that keeps rider `id`, stored at `from`, on `lead`: `null` when no pose in its frame does. */
  const landedOn = (lead: Landing, id: NodeId, from: unknown): unknown => {
    const own = planesOf(id);
    const leads = planesOf(lead.id);
    const frame = frameAtOrAbove(before, scene.get(id)!.parent);
    const together = frame === frameAtOrAbove(before, scene.get(lead.id)!.parent)
      && frameAtOrAbove(after, parentOf(id)) === frameAtOrAbove(after, parentOf(lead.id));
    // Stored side by side and seen through the same planes, the two are measured as they are stored.
    if (together && samePlanes(own, leads) && (samePlane(own.before, own.after) || steady.has(lead.id))) {
      return movedAlong(pc, { from: lead.from, to: lead.to, d: descriptorOf(lead.id) }, from, descriptorOf(id));
    }
    const seen = (at: NodeId, world: unknown, plane: PlaneMap | null) => carryPose(descriptorOf(at), world, invertPlane(plane));
    const world = frame === null ? from : composeWorldPose({ ...before, getPose: (at) => (at === id ? from : before.getPose(at)) }, id, pc.compose);
    const moved = movedAlong(pc, {
      from: seen(lead.id, composeWorldPose(before, lead.id, pc.compose), leads.before),
      to: seen(lead.id, composeWorldPose(after, lead.id, pc.compose), leads.after),
      d: descriptorOf(lead.id),
    }, seen(id, world, own.before), descriptorOf(id));
    return rebaseLocalPose(after, carryPose(descriptorOf(id), moved, own.after), parentOf(id), pc.compose, pc.decompose);
  };

  /** Whether rider `id`, stored in `frame`, is brought along by it as it is stored. */
  const rides = (id: NodeId, frame: NodeId): boolean => {
    const own = planesOf(id);
    return steady.has(frame) && (samePlane(own.before, own.after) ? samePlane(planesOf(frame).before, planesOf(frame).after)
      : samePlanes(own, planesOf(frame)));
  };

  /** Notes whether what `id` holds, `id` now going from stored `from` to `to`, is still read as it is stored. */
  const settle = (id: NodeId, from: unknown, to: unknown): void => {
    const { before: was, after: now } = planesOf(id);
    const d = descriptorOf(id);
    const a = d.getBounds(from);
    const b = d.getBounds(to);
    // One put on another plane at the size it is stored with, rather than the size it was seen at, is.
    if (samePlane(was, now) || (near(a.width, b.width) && near(a.height, b.height))) steady.add(id);
  };

  const visited = new Set<NodeId>();
  /** Decides everything under `at`, which `lead` brings along; false when one cannot be stored. `under` is the lead and
   *  its riders so far. */
  const bring = (at: NodeId, lead: Landing, under: Set<NodeId>): boolean => {
    for (const id of scene.childrenOf(at)) {
      const node = scene.get(id);
      if (!node || visited.has(id)) continue;
      if (written.has(id)) {
        if (!start(id)) return false;
        continue;
      }
      if (parentOf(id) !== at) continue;
      visited.add(id);
      under.add(id);
      // What a derived node is shown at is never stored: the pose it was authored at moves instead.
      const derived = node.derivePose !== undefined;
      const from = derived ? node.pose : shownStored(id);
      const frame = composesFrames(pc) ? frameAtOrAbove(before, at) as NodeId | null : null;
      let to: unknown = from;
      if (frame === null || !under.has(frame) || !rides(id, frame)) {
        to = landedOn(lead, id, from);
        if (to === null) {
          // In a singular frame before and after, it stays as it is stored.
          if (frameAtOrAbove(after, at) !== frame) return false;
          to = node.pose;
        }
      }
      settle(id, from, to);
      if (!derived) stored.set(id, to);
      if (!sameValue(node.pose, to)) out.push(coreOps.setPose<unknown>({ id, from: node.pose, to, label }));
      if (!bring(id, lead, under)) return false;
    }
    return true;
  };
  const start = (id: NodeId): boolean => {
    if (visited.has(id) || !scene.get(id)) return true;
    visited.add(id);
    const lead: Landing = { id, from: shownStored(id), to: written.get(id) };
    settle(id, lead.from, lead.to);
    return bring(id, lead, new Set([id]));
  };

  const underWritten = (id: NodeId): boolean => {
    for (let at = scene.get(id)?.parent ?? null; at !== null; at = scene.get(at)?.parent ?? null) if (written.has(at)) return true;
    return false;
  };
  const tops = [...written.keys()].filter((id) => !underWritten(id));
  for (const id of [...tops, ...written.keys()]) if (!start(id)) return null;
  return out;
}
