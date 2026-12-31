import { sameValue } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import type { SnapTarget, BehaviorResult, CloneBehavior, MoveBehavior, MoveEnd, GestureContext } from '@weasel-js/core/engine';
import { scratchKey, getScratch, setScratch, type ScratchKey } from '@weasel-js/routing';
import { holderOf } from '@weasel-js/select';
import { after } from '@weasel-js/registry';
import * as coreOps from '@weasel-js/core/ops';
import { landingOps } from '../commit/reparent';
import { announcedSnap, announceSnap, claimDrop } from '../dropClaim';
import { draggedRoots } from './draggedRoots';

/** A snap that has captured the drag, as the last frame found it. */
interface Held<TPose> {
  target: SnapTarget<TPose>;
  /** Each dragged node's slot in it: a world pose, in the plane of the target's layer. */
  slots: ReadonlyMap<string, TPose>;
  /** What the frame posed each node with, as stored. */
  posed: ReadonlyMap<string, TPose>;
}

interface SnapState<TPose> {
  /** The container the pointer is resting over, and whether it has rested there long enough. */
  dwell: { parentId: string; done: boolean; cancel: () => void } | null;
  /** The container that has captured the drag, held or not: an earlier behavior's drop holds it off. */
  captured: string | null;
  held: Held<TPose> | null;
}

type StateKey = ScratchKey<SnapState<unknown>>;

/** How many snap behaviors have been built: each keeps its state under a key of its own, so two on one
 *  binding never share a dwell timer. */
let built = 0;

function getState<TPose>(ctx: GestureContext<TPose>, key: StateKey): SnapState<TPose> {
  let s = getScratch(ctx.scratch, key) as SnapState<TPose> | undefined;
  if (!s) {
    s = { dwell: null, captured: null, held: null };
    setScratch(ctx.scratch, key, s as SnapState<unknown>);
  }
  return s;
}

/** Which gesture a snap is answering: a move takes the dragged nodes into the container, a clone fresh copies. */
type Gesture = 'move' | 'clone';

/** Whether `snap` would put a dragged node inside itself: its container is one of them or under one. */
function intoDragged<TPose>(ctx: GestureContext<TPose>, snap: SnapTarget<TPose>): boolean {
  return holderOf(new Set(ctx.draggedIds), snap.parentId, (id) => ctx.adapter.getParent(id)) !== null;
}

/** Whether `snap`'s container takes what the gesture brings it now, and sits outside the dragged nodes a move would
 *  put in it. */
function takes<TPose>(ctx: GestureContext<TPose>, snap: SnapTarget<TPose>, gesture: Gesture): boolean {
  const admitted = ctx.admits ? ctx.admits(snap.parentId) : ctx.adapter.getNode(snap.parentId) !== undefined;
  return admitted && (gesture === 'clone' || !intoDragged(ctx, snap));
}

/** The layer `id` is on, or null in an adapter whose nodes have none. */
function layerOf<TPose>(ctx: GestureContext<TPose>, id: string): string | null {
  return (ctx.adapter.getNode(id) as { layer?: string } | undefined)?.layer ?? null;
}

/** `pose`, `id`'s in the world of layer `from`, in the world of layer `to`. */
function across<TPose>(ctx: GestureContext<TPose>, id: string, pose: TPose, from: string | null, to: string | null): TPose {
  return ctx.frames ? ctx.frames.acrossLayers(id, pose, from, to) : pose;
}

function stopDwell<TPose>(s: SnapState<TPose>): void {
  s.dwell?.cancel();
  s.dwell = null;
}

/**
 * Move behavior that drops the dragged nodes into a container the pointer
 * hovers over for `dwellMs`, reparenting each and giving it the slot
 * `findTarget` answers for its id. A node `findTarget` has no slot for in
 * that container rides along with the first, at its offset from it.
 *
 * A container that does not take the nodes, as `canDropInto` or a lock says, is
 * passed over as though `findTarget` had answered `null`. A mark takes drops
 * only where a `canDropInto` dep says so.
 *
 * Where several behaviors on one binding would take the drop, the first in
 * order has it, in the preview as at the release.
 *
 * The dwell is what keeps a drag that merely passes over a container from
 * being captured by it. On an Alt-drag clone the copies drop in the same way
 * and the originals stay put.
 */
export function snapToContainer<TPose>(args: {
  dwellMs: number;
  findTarget: (
    draggedId: string,
    worldX: number,
    worldY: number,
  ) => SnapTarget<TPose> | null;
  isInstant?: (target: SnapTarget<TPose>) => boolean;
  moveLabel?: string;
  reparentLabel?: string;
}): MoveBehavior<TPose> {
  const { dwellMs, findTarget, isInstant, moveLabel = 'Move', reparentLabel = 'Move and reparent' } = args;
  const key: StateKey = scratchKey<SnapState<unknown>>(`snapToContainer.${++built}`);

  /** Each dragged node's slot in the snapped container: the snapped slot for
   *  the first, and for each other node the one `findTarget` answers for it. */
  const slotsFor = (ctx: GestureContext<TPose>, snap: SnapTarget<TPose>): Map<string, TPose> => {
    const [primary, ...rest] = draggedRoots(ctx);
    const slots = new Map<string, TPose>();
    if (primary === undefined) return slots;
    slots.set(primary, snap.slotPose);
    for (const id of rest) {
      const own = findTarget(id, ctx.pointer.worldX, ctx.pointer.worldY);
      if (own?.parentId === snap.parentId) slots.set(id, own.slotPose);
    }
    return slots;
  };
  // A slot is a world pose in the container's plane, a preview is in the frame and plane the node is stored in now,
  // and the drag is measured in the edited plane. A move's origin is as stored; a clone's is in the edited world.
  const snapped = (ctx: GestureContext<TPose>, { target: snap, slots }: Pick<Held<TPose>, 'target' | 'slots'>, gesture: Gesture): BehaviorResult<TPose> & { poses: Map<string, TPose> } => {
    const id = draggedRoots(ctx)[0];
    const inLayer = layerOf(ctx, snap.parentId);
    const start = ctx.origin.get(id);
    const startWorld = start === undefined || gesture === 'clone'
      ? start : across(ctx, id, ctx.frames?.toWorld(id, start) ?? start, layerOf(ctx, id), null);
    const toSlot = startWorld !== undefined ? ctx.offset?.(startWorld, across(ctx, id, snap.slotPose, inLayer, null)) : undefined;
    const poses = new Map<string, TPose>();
    for (const [at, slot] of slots) {
      const shown = ctx.frames ? ctx.frames.toLocal(at, across(ctx, at, slot, inLayer, layerOf(ctx, at))) : slot;
      if (shown !== null) poses.set(at, shown);
    }
    return {
      ...(toSlot ? { transform: { kind: 'translate' as const, ...toSlot } } : {}),
      poses,
      snap,
    };
  };

  /** Whether the pointer has rested over `parentId` for the dwell, starting one when it has only now come over it. */
  const rested = (ctx: GestureContext<TPose>, s: SnapState<TPose>, parentId: string): boolean => {
    if (s.dwell?.parentId === parentId) return s.dwell.done;
    stopDwell(s);
    const dwell = {
      parentId,
      done: false,
      cancel: after(dwellMs, () => {
        dwell.done = true;
        ctx.refresh?.();
      }),
    };
    s.dwell = dwell;
    return false;
  };

  const track = (ctx: GestureContext<TPose>, gesture: Gesture): BehaviorResult<TPose> | undefined => {
    const s = getState<TPose>(ctx, key);
    const [primary] = draggedRoots(ctx);
    const found = primary === undefined ? null : findTarget(primary, ctx.pointer.worldX, ctx.pointer.worldY);
    const target = found && takes(ctx, found, gesture) ? found : null;
    const before = s.held;
    s.held = null;
    // Staying in the container that has the drag keeps it, at the slot under the pointer now.
    const captured = target !== null
      && (s.captured === target.parentId || isInstant?.(target) === true || rested(ctx, s, target.parentId));
    if (target === null || captured) stopDwell(s);
    s.captured = captured ? target.parentId : null;
    // Letting go withdraws the target it announced, which the commit reads, unless another has announced one since.
    if (!captured || !claimDrop(ctx, s)) return before && announcedSnap(ctx, s) ? { snap: null } : undefined;
    const slots = slotsFor(ctx, target);
    const answer = snapped(ctx, { target, slots }, gesture);
    s.held = { target, slots, posed: answer.poses };
    announceSnap(ctx, s);
    return answer;
  };
  const cancel = (ctx: GestureContext<TPose>): void => { stopDwell(getState<TPose>(ctx, key)); };

  const clone: CloneBehavior<TPose> = {
    onMove: (ctx) => track(ctx, 'clone'),
    onCancel: cancel,
    onEnd(ctx, end) {
      if (end.answered) return cancel(ctx);
      const held = released<TPose>(ctx, key, 'clone', end.withdrawSnap);
      if (!held) return undefined;
      // The clone lands each copy where its frame posed it, which a singular frame leaves its slot out of.
      return end.copyOps({ parentId: held.target.parentId, poses: new Map([...held.slots].filter(([id]) => !held.posed.has(id))) });
    },
  };

  return {
    clone,
    onMove: (ctx) => track(ctx, 'move'),
    onCancel: cancel,
    onEnd(ctx, end) {
      if (end.answered) return cancel(ctx);
      const held = released<TPose>(ctx, key, 'move', end.withdrawSnap);
      return held ? plantOps(ctx, end, held.target, landings(ctx, held), moveLabel, reparentLabel) : undefined;
    },
  };
}

/** Where a move's release puts each node with a slot: there, or where the frame shows it once a later behavior moved
 *  it off that. World poses, in the plane of the container's layer. */
function landings<TPose>(ctx: GestureContext<TPose>, { target, slots, posed }: Held<TPose>): Map<string, TPose> {
  return new Map([...slots].map(([id, slot]) => {
    const shown = ctx.current.get(id);
    const held = shown === undefined || !posed.has(id) || sameValue(shown, posed.get(id));
    return [id, held ? slot : inContainersPlane(ctx, target, id, shown)];
  }));
}

/** `id`'s stored pose `shown` in world, in the plane of the layer `snap`'s container is on. */
function inContainersPlane<TPose>(ctx: GestureContext<TPose>, snap: SnapTarget<TPose>, id: string, shown: TPose): TPose {
  return across(ctx, id, ctx.frames?.toWorld(id, shown) ?? shown, layerOf(ctx, id), layerOf(ctx, snap.parentId));
}

/** What this behavior's own snap lets a drag go into, if anything: another behavior's snap, or a container that no
 *  longer takes it, is none, and the target it announced is withdrawn. Its dwell timer stops either way. */
function released<TPose>(
  ctx: GestureContext<TPose>, key: StateKey, gesture: Gesture,
  withdrawSnap: ((target: SnapTarget<TPose>) => void) | undefined,
): Held<TPose> | null {
  const s = getState<TPose>(ctx, key);
  stopDwell(s);
  const { held } = s;
  if (held === null || (draggedRoots(ctx).length > 0 && takes(ctx, held.target, gesture))) return held;
  s.held = null;
  withdrawSnap?.(held.target);
  return null;
}

/** A move's commit into `snap`: each node with a slot goes there, the rest
 *  land where the drag left them, and every one is reparented under it.
 *  `null`, refusing the commit, when `snap`'s frame is singular. */
function plantOps<TPose>(
  ctx: GestureContext<TPose>,
  end: MoveEnd,
  snap: SnapTarget<TPose>,
  slots: ReadonlyMap<string, TPose>,
  moveLabel: string,
  reparentLabel: string,
): Op[] | null {
  const ops: Op[] = [];
  const landed = new Map<string, string | null>();
  const inLayer = layerOf(ctx, snap.parentId);
  const reparent = (id: string): void => {
    const oldParent = ctx.adapter.getParent(id);
    if (oldParent !== snap.parentId) {
      landed.set(id, snap.parentId);
      // Onto the container's layer when it is on another, as any move into a container lands.
      const from = layerOf(ctx, id) ?? '';
      const to = layerOf(ctx, id) === null ? from : inLayer ?? from;
      ops.push(...landingOps(id, oldParent, from, snap.parentId, undefined, to, reparentLabel));
    }
  };
  const roots = draggedRoots(ctx);
  for (const id of roots) {
    const slot = slots.get(id);
    if (slot === undefined) continue;
    const to = ctx.frames ? ctx.frames.toLocalUnder(snap.parentId, slot) : slot;
    if (to === null) return null;
    ops.push(coreOps.setPose<TPose>({ id, from: ctx.adapter.getPose(id), to, label: moveLabel }));
    reparent(id);
  }
  // A node with no slot of its own lands where the preview drew it, and what is under it with it.
  const rest = roots.filter((id) => !slots.has(id));
  ops.push(...end.translateOps(rest.filter((id) => ctx.adapter.getParent(id) === snap.parentId)));
  for (const id of rest) {
    const shown = ctx.current.get(id);
    if (ctx.adapter.getParent(id) === snap.parentId || shown === undefined) continue;
    const to = ctx.frames ? ctx.frames.toLocalUnder(snap.parentId, inContainersPlane(ctx, snap, id, shown)) : shown;
    if (to === null) return null;
    ops.push(coreOps.setPose<TPose>({ id, from: ctx.adapter.getPose(id), to, label: moveLabel }));
    reparent(id);
  }
  if (landed.size > 0 && ctx.followerOps) {
    // What each landed node carries moves as it does: onto its slot, or where the drag leaves it.
    const carriedBy = new Map<string, { dx: number; dy: number }>();
    if (ctx.frames && ctx.offset) {
      for (const id of landed.keys()) {
        const origin = ctx.origin.get(id);
        const slot = slots.get(id);
        const to = slot !== undefined ? across(ctx, id, slot, inLayer, layerOf(ctx, id))
          : ctx.current.has(id) ? ctx.frames.toWorld(id, ctx.current.get(id)!) : undefined;
        if (origin !== undefined && to !== undefined) carriedBy.set(id, ctx.offset(ctx.frames.toWorld(id, origin), to));
      }
    }
    const followers = ctx.followerOps(landed, reparentLabel, carriedBy);
    if (followers === null) return null;
    ops.push(...followers);
  }
  return ops;
}
