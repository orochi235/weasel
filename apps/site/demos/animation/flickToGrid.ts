import type { Dims, MoveBehavior, RectPose as Pose, useVelocityTracker } from '@weasel-js/core';
import type { AnimationHandle, Animator, PhysicsHandle } from '@weasel-js/animator';
import * as ops from '@weasel-js/core/ops';

interface Vec2 { x: number; y: number }

export const FLICK_GRID = 60;
export const FLICK_BLOCK = 40;
export const FLICK_COAST_MS = 180;

/** The grid cell nearest `p` that leaves the block wholly on a stage of `area`. */
export function nearestGridCell(p: Vec2, area: Dims): Vec2 {
  const round = (v: number) => Math.round(v / FLICK_GRID) * FLICK_GRID;
  const lastCell = (side: number) => Math.floor((side - FLICK_BLOCK) / FLICK_GRID) * FLICK_GRID;
  return {
    x: Math.max(0, Math.min(lastCell(area.width), round(p.x))),
    y: Math.max(0, Math.min(lastCell(area.height), round(p.y))),
  };
}

/** A flick in flight: how to record it where it stands, re-aim it, or end it unrecorded. */
interface Flight {
  land(): void;
  refit(): void;
  /** Ends the flight where it stands, recording nothing, with nothing of it left on the animator. */
  stop(): void;
  /** The cell the spring is snapping to; null while the block still coasts. */
  aim(): Vec2 | null;
}

/** The block as it rests on the stage, and how to move it there without an undo entry. */
export interface RestingBlock {
  pose: Pose;
  place(pose: Pose): void;
}

export interface Flick {
  /** The move behavior: on release, coast on the flick velocity, then snap to the nearest grid cell. */
  behavior: MoveBehavior<Pose>;
  /**
   * The stage resized. A flight re-aims at the cell nearest where its coast ended that fits now;
   * a drag is left alone; a resting block that no longer fits moves to the nearest cell that does.
   */
  resized(resting: RestingBlock | undefined): void;
  /** Ends any flight unrecorded: the demo is going away. */
  stop(): void;
  /** The cell the flight in progress is snapping to; null with none, or while it coasts. */
  aim(): Vec2 | null;
}

/**
 * On release the block coasts on the flick velocity, then the same in-flight physics is retargeted
 * to the nearest grid cell. One animation throughout: `PhysicsHandle.setTarget` turns the decay into
 * a spring without restarting. It runs on the node's pose target, so each frame is a pose override,
 * and the whole flick records as one transform once it lands. The coast is timed on the animator's
 * clock, so a pause or a time scale holds or stretches it with the motion.
 */
export function createFlick(args: {
  animator: Animator;
  tracker: Pick<ReturnType<typeof useVelocityTracker>, 'reset' | 'record' | 'getVelocity'>;
  area: () => Dims;
}): Flick {
  const { animator, tracker, area } = args;
  const PREV = 'flickToGrid.prev';
  const pointer = (ctx: { pointer: { worldX: number; worldY: number } }): Vec2 =>
    ({ x: ctx.pointer.worldX, y: ctx.pointer.worldY });
  let flight: Flight | null = null;
  let dragging = false;

  const behavior: MoveBehavior<Pose> = {
    onStart(ctx) {
      flight?.land();
      dragging = true;
      tracker.reset();
      ctx.scratch[PREV] = pointer(ctx);
    },
    onMove(ctx) {
      const prev = ctx.scratch[PREV] as Vec2;
      const now = pointer(ctx);
      tracker.record(now.x - prev.x, now.y - prev.y, performance.now());
      ctx.scratch[PREV] = now;
    },
    onCancel() {
      dragging = false;
    },
    onEnd(ctx, end) {
      dragging = false;
      if (end.answered) return undefined;
      const id = ctx.draggedIds[0];
      const release = id ? ctx.current.get(id) : undefined;
      const target = id ? ctx.adapter.poseTarget?.(id) : undefined;
      if (!id || !release || !target) return undefined;
      const from = ctx.origin.get(id) ?? target.committed();

      let live: Pose = release;
      let ended = false;
      /** Where the coast ended, before any stage clamped it: what every refit aims from. */
      let wanted: Vec2 | null = null;
      let aim: Vec2 | null = null;
      let handle: PhysicsHandle<Pose> | undefined;
      let coast: AnimationHandle | undefined;
      const stop = (): void => {
        if (ended) return;
        ended = true;
        if (flight === self) flight = null;
        coast?.cancel();
        handle?.cancel();
      };
      const land = (settled = false): void => {
        if (ended) return;
        stop();
        // A flick too slow to coast rests before the retarget below, so it snaps here.
        const to = settled && !aim
          ? { ...live, ...nearestGridCell(live, area()) }
          // The target committed the landing untracked; put the document back so the op records the move.
          : target.committed();
        target.commit(from);
        ctx.adapter.applyOps?.([ops.setPose<Pose>({ id, from, to })], 'flick');
      };
      const snap = (): void => {
        if (!wanted || !handle) return;
        aim = nearestGridCell(wanted, area());
        handle.setTarget({ ...live, ...aim });
      };
      const self: Flight = { land: () => land(), refit: snap, stop, aim: () => aim };
      flight = self;
      const { vx, vy } = tracker.getVelocity(performance.now());
      handle = animator.physics<Pose>({
        target,
        from: release,
        to: null, // start in decay mode
        // useVelocityTracker reports px/ms; physics velocity is units/sec.
        velocity: { x: vx * 1000, y: vy * 1000, width: 0, height: 0 },
        damping: 5,
        stiffness: 80,
        onTick: (p) => { live = p; },
        onDone: () => land(true),
      });
      if (ended) return null;
      coast = animator.timeline({
        tracks: [],
        duration: FLICK_COAST_MS,
        label: 'flick coast',
        onDone: () => {
          if (ended) return;
          wanted = { x: live.x, y: live.y };
          snap();
        },
      });
      return null;
    },
  };

  return {
    behavior,
    resized(resting) {
      if (flight) {
        flight.refit();
        return;
      }
      if (dragging || !resting) return;
      const { width, height } = area();
      const { pose } = resting;
      if (pose.x >= 0 && pose.y >= 0 && pose.x + pose.width <= width && pose.y + pose.height <= height) return;
      resting.place({ ...pose, ...nearestGridCell(pose, { width, height }) });
    },
    stop: () => flight?.stop(),
    aim: () => flight?.aim() ?? null,
  };
}
