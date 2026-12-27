import { definesFrame } from '@weasel-js/core/engine';
import { sameValue } from '@weasel-js/core';
import type { Op } from '@weasel-js/core';
import type { SnapTarget, BehaviorResult, CloneBehavior, MoveBehavior, MoveEnd, GestureContext } from '@weasel-js/core/engine';
import { scratchKey, getScratch, setScratch, type ScratchKey } from '@weasel-js/routing';
import { holderOf, outermost } from '@weasel-js/select';
import { after } from '@weasel-js/registry';
import * as coreOps from '@weasel-js/core/ops';
import { landingOps } from '../commit/reparent';

interface SnapState<TPose> {
  pendingTarget: SnapTarget<TPose> | null;
  cancelPending: (() => void) | null;
  committedSnap: SnapTarget<TPose> | null;
  /** What the last frame posed each node with, as stored. */
  posed: ReadonlyMap<string, TPose>;
}

type StateKey = ScratchKey<SnapState<unknown>>;

/** How many snap behaviors have been built: each keeps its state under a key of its own, so two on one
 *  binding never share a dwell timer. */
let built = 0;

function getState<TPose>(ctx: GestureContext<TPose>, key: StateKey): SnapState<TPose> {
  let s = getScratch(ctx.scratch, key) as SnapState<TPose> | undefined;
  if (!s) {
    s = { pendingTarget: null, cancelPending: null, committedSnap: null, posed: new Map() };
    setScratch(ctx.scratch, key, s as SnapState<unknown>);
  }
  return s;
}

/** The dragged nodes no other dragged one holds: each is planted, and the rest ride inside it. */
function rootsOf<TPose>(ctx: GestureContext<TPose>): readonly string[] {
  return outermost(ctx.draggedIds, (id) => ctx.adapter.getParent(id));
}

/** Whether `snap` would put a dragged node inside itself: its container is one of them or under one. */
function intoDragged<TPose>(ctx: GestureContext<TPose>, snap: SnapTarget<TPose>): boolean {
  return holderOf(new Set(ctx.draggedIds), snap.parentId, (id) => ctx.adapter.getParent(id)) !== null;
}

function clearTimer<TPose>(s: SnapState<TPose>) {
  s.cancelPending?.();
  s.cancelPending = null;
  s.pendingTarget = null;
}

/**
 * Move behavior that drops the dragged nodes into a container the pointer
 * hovers over for `dwellMs`, reparenting each and giving it the slot
 * `findTarget` answers for its id. A node `findTarget` has no slot for in
 * that container rides along with the first, at its offset from it.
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
    const [primary, ...rest] = rootsOf(ctx);
    const slots = new Map<string, TPose>([[primary, snap.slotPose]]);
    for (const id of rest) {
      const own = findTarget(id, ctx.pointer.worldX, ctx.pointer.worldY);
      if (own?.parentId === snap.parentId) slots.set(id, own.slotPose);
    }
    return slots;
  };
  // Where a move's release puts each: its slot, or where the frame shows it once a later behavior moved it off that.
  const landings = (ctx: GestureContext<TPose>, snap: SnapTarget<TPose>): Map<string, TPose> => {
    const { posed } = getState<TPose>(ctx, key);
    return new Map([...slotsFor(ctx, snap)].map(([id, slot]) => {
      const shown = ctx.current.get(id);
      const held = shown === undefined || !posed.has(id) || sameValue(shown, posed.get(id));
      return [id, held ? slot : ctx.frames?.toWorld(id, shown) ?? shown];
    }));
  };
  // A slot is a world pose; a preview shows it in the frame the node is stored in now.
  // A move's origin is as stored and a clone's is in world.
  const snapped = (ctx: GestureContext<TPose>, snap: SnapTarget<TPose>, originInWorld: boolean): BehaviorResult<TPose> => {
    const id = rootsOf(ctx)[0];
    const start = ctx.origin.get(id);
    const startWorld = start === undefined || originInWorld ? start : ctx.frames?.toWorld(id, start) ?? start;
    const toSlot = startWorld !== undefined ? ctx.offset?.(startWorld, snap.slotPose) : undefined;
    const poses = new Map<string, TPose>();
    for (const [at, slot] of slotsFor(ctx, snap)) {
      const shown = ctx.frames ? ctx.frames.toLocal(at, slot) : slot;
      if (shown !== null) poses.set(at, shown);
    }
    getState<TPose>(ctx, key).posed = poses;
    return {
      ...(toSlot ? { transform: { kind: 'translate' as const, ...toSlot } } : {}),
      poses,
      snap,
    };
  };

  const track = (ctx: GestureContext<TPose>, originInWorld: boolean): BehaviorResult<TPose> | undefined => {
    const s = getState<TPose>(ctx, key);
    const found = findTarget(rootsOf(ctx)[0], ctx.pointer.worldX, ctx.pointer.worldY);
    const target = found && !intoDragged(ctx, found) ? found : null;

    // Leaving a container withdraws the target it announced, which the commit reads.
    let left: BehaviorResult<TPose> | undefined;
    if (s.committedSnap) {
      // Staying in the committed container keeps it, at the slot under the pointer now.
      if (target && target.parentId === s.committedSnap.parentId) {
        s.committedSnap = target;
        return snapped(ctx, target, originInWorld);
      }
      s.committedSnap = null;
      s.posed = new Map();
      left = { snap: null };
    }

    if (!target) {
      clearTimer(s);
      return left;
    }

    if (isInstant?.(target)) {
      clearTimer(s);
      s.committedSnap = target;
      return snapped(ctx, target, originInWorld);
    }

    if (s.pendingTarget?.parentId === target.parentId) {
      s.pendingTarget = target;
      return left;
    }
    clearTimer(s);
    s.pendingTarget = target;
    s.cancelPending = after(dwellMs, () => {
      s.committedSnap = s.pendingTarget;
      s.pendingTarget = null;
      s.cancelPending = null;
      ctx.refresh?.();
    });
    return left;
  };
  const cancel = (ctx: GestureContext<TPose>): void => { clearTimer(getState<TPose>(ctx, key)); };

  const clone: CloneBehavior<TPose> = {
    onMove: (ctx) => track(ctx, true),
    onCancel: cancel,
    onEnd(ctx, end) {
      const snap = released(ctx, key);
      if (!snap) return undefined;
      // The clone lands each copy where its frame posed it, which a singular frame leaves its slot out of.
      const { posed } = getState<TPose>(ctx, key);
      return end.copyOps({ parentId: snap.parentId, poses: new Map([...slotsFor(ctx, snap)].filter(([id]) => !posed.has(id))) });
    },
  };

  return {
    clone,
    onMove: (ctx) => track(ctx, false),
    onCancel: cancel,
    onEnd(ctx, end) {
      const snap = released(ctx, key);
      return snap ? plantOps(ctx, end, snap, landings(ctx, snap), moveLabel, reparentLabel) : undefined;
    },
  };
}

/** The container this behavior's own snap lets a drag go into, if any: another behavior's snap, a container
 *  removed since it was found, or one inside the drag is none. Its dwell timer stops either way. */
function released<TPose>(ctx: GestureContext<TPose>, key: StateKey): SnapTarget<TPose> | null {
  const s = getState<TPose>(ctx, key);
  clearTimer(s);
  const snap = s.committedSnap;
  return snap && ctx.adapter.getNode(snap.parentId) !== undefined && !intoDragged(ctx, snap) ? snap : null;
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
  const layerOf = (id: string): string | undefined => (ctx.adapter.getNode(id) as { layer?: string } | undefined)?.layer;
  const reparent = (id: string): void => {
    const oldParent = ctx.adapter.getParent(id);
    if (oldParent !== snap.parentId) {
      landed.set(id, snap.parentId);
      // Onto the container's layer when it is on another, as any move into a container lands.
      const from = layerOf(id) ?? '';
      const to = layerOf(id) === undefined ? from : layerOf(snap.parentId) ?? from;
      ops.push(...landingOps(id, oldParent, from, snap.parentId, undefined, to, reparentLabel));
    }
  };
  for (const [id, slot] of slots) {
    const to = ctx.frames ? ctx.frames.toLocalUnder(snap.parentId, slot) : slot;
    if (to === null) return null;
    ops.push(coreOps.setPose<TPose>({ id, from: ctx.adapter.getPose(id), to, label: moveLabel }));
    reparent(id);
  }
  // A node with no slot of its own lands where the preview drew it.
  const rest = rootsOf(ctx).filter((id) => !slots.has(id));
  const moved = end.translateOps(rest);
  ops.push(...moved);
  for (const id of rest) {
    const was = ctx.adapter.getParent(id);
    reparent(id);
    if (was === snap.parentId) continue;
    const kept = keptInPlace(ctx, snap.parentId, id, moved, reparentLabel);
    if (kept === null) return null;
    ops.push(...kept);
  }
  if (landed.size > 0 && ctx.followerOps) {
    // What each landed node carries moves as it does: onto its slot, or where the drag leaves it.
    const carriedBy = new Map<string, { dx: number; dy: number }>();
    if (ctx.frames && ctx.offset) {
      for (const id of landed.keys()) {
        const origin = ctx.origin.get(id);
        const to = slots.get(id) ?? (ctx.current.has(id) ? ctx.frames.toWorld(id, ctx.current.get(id)!) : undefined);
        if (origin !== undefined && to !== undefined) carriedBy.set(id, ctx.offset(ctx.frames.toWorld(id, origin), to));
      }
    }
    const followers = ctx.followerOps(landed, reparentLabel, carriedBy);
    if (followers === null) return null;
    ops.push(...followers);
  }
  return ops;
}

/**
 * The ops that keep `id`, reparented into `parentId`, where `moved` left it:
 * its pose made local to the new frame, and through an envelope, the poses of
 * what shares its frame. `null` when `parentId`'s frame is singular.
 */
function keptInPlace<TPose>(
  ctx: GestureContext<TPose>,
  parentId: string,
  id: string,
  moved: readonly Op[],
  label: string,
): Op[] | null {
  const frames = ctx.frames;
  if (frames === undefined) return [];
  const translated = new Map(moved.filter((op) => op.name === 'transform')
    .map((op) => [(op.args as { id: string }).id, (op.args as { to: TPose }).to]));
  const ops: Op[] = [];
  const keep = (at: string): boolean => {
    const from = translated.get(at) ?? ctx.adapter.getPose(at);
    const to = frames.toLocalUnder(parentId, frames.toWorld(at, from));
    if (to === null) return false;
    ops.push(coreOps.setPose<TPose>({ id: at, from, to, label }));
    const node = ctx.adapter.getNode(at) as { dependsOn?: unknown; derivePose?: unknown } | undefined;
    if (node === undefined || definesFrame(node)) return true;
    for (const child of ctx.adapter.getNodes()) {
      if ((child as { parent?: string | null }).parent === at && !keep(child.id)) return false;
    }
    return true;
  };
  return keep(id) ? ops : null;
}
