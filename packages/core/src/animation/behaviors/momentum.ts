import type { Op } from 'core/ops/types';
import type { MoveBehavior, GestureContext } from 'interactions/gestures/types';
import { scratchKey, getScratch, setScratch } from '@weasel-js/routing';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import type { Target } from '@weasel-js/animator';
import type { Animator } from '@weasel-js/animator';
import type { Coast, CoastArgs } from './coast';
import { coastByWrite } from './coastByWrite';
import { coastOnTargets } from './coastOnTargets';
import type { Rect } from '@weasel-js/geom';
import { createVelocityTracker, type VelocityTracker } from 'core/viewport/createVelocityTracker';

/** Options for the `momentum` move behavior. */
export interface MomentumOptions {
  /** Required: the per-Canvas animator that will own the decay. */
  animator: Animator;
  /**
   * The share of its speed a coast keeps each second, in (0, 1). Default 0.92. 1, which would
   * never slow, is refused, as are 0 and anything outside the range.
   */
  friction?: number;
  threshold?: number;    // default 200 world units/sec; the slowest release that coasts
  /** How far back, in ms, the release velocity is averaged. Default 80ms; anything not a positive
   *  finite number is refused. A pointer at rest for longer than this before the release throws nothing. */
  velocitySampleMs?: number;
  /** Optional clock override for tests. Defaults to `Date.now`. */
  now?: () => number;
  /**
   * Optional bounds for the object's top-left corner (in world units): the
   * coast keeps the object's `(x, y)` inside the rect. Object size is ignored,
   * so to keep an object fully inside, shrink the rect by the object's width
   * and height. A release with the corner outside puts it on the nearest edge
   * first: a velocity component heading back in coasts in from there, and one
   * heading out has met that edge.
   */
  bounds?: Rect;
  /**
   * What happens where the corner's path first crosses an edge going out, a
   * point that does not depend on the frame rate. 'stop' settles there, on both
   * axes, at once. 'continue' stops only the axis that met the edge, and the
   * other keeps its position and speed, so the object drifts along the edge.
   * Default 'stop'.
   */
  boundary?: 'stop' | 'continue';
  /** How to translate poses. Default `AUTO_POSE_DESCRIPTOR`. */
  poseDescriptor?: PoseDescriptor<unknown>;
}

/** The drag's velocity so far, and where the pointer last was, to turn its next position into a delta. */
interface Throw {
  tracker: VelocityTracker;
  x: number;
  y: number;
}

const THROW = scratchKey<Throw>('momentum.throw');

/**
 * Move behavior that keeps a dragged node coasting after the pointer is
 * released, at the velocity it was traveling, until friction brings it to
 * rest. A release slower than `threshold` does not coast at all.
 *
 * The whole flick, coast included, records as one undoable transform, written
 * once it comes to rest. Over an adapter with `poseTarget`, which a
 * scene-backed one has, each node coasts on its own pose target, so anything
 * else animating it adds, and it runs under the node's `pose:<id>` key, which
 * `cancelKey`, `pauseKey`, and `isActive` reach; over one without, the coast is shown through
 * `previewPoses`, or written through `setPose` each frame. Dragging a node
 * again while it coasts stops the coast and records it where it stands. A
 * `tweenPose` or `springPose` of a coasting node ends its coast. A node
 * something else moves or deletes mid-coast, an undo included, drops out of
 * the coast where that left it, and nothing is recorded for it.
 */
export function momentum<TPose>(opts: MomentumOptions): MoveBehavior<TPose> {
  const friction = opts.friction ?? 0.92;
  if (!(friction > 0 && friction < 1)) {
    throw new RangeError(`momentum: friction is the share of speed a coast keeps a second, in (0, 1), not ${friction}`);
  }
  const threshold = opts.threshold ?? 200;
  const sampleMs = opts.velocitySampleMs ?? 80;
  if (!(sampleMs > 0 && Number.isFinite(sampleMs))) {
    throw new RangeError(`momentum: velocitySampleMs is a positive number of ms, not ${sampleMs}`);
  }
  const now = opts.now ?? (() => Date.now());
  const d = (opts.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<TPose>;

  /** Starts measuring the drag's velocity from where the pointer is now. */
  const startThrow = (ctx: GestureContext<TPose>): void => {
    const tracker = createVelocityTracker({ windowMs: sampleMs });
    const { worldX: x, worldY: y } = ctx.pointer;
    tracker.record(0, 0, now());
    setScratch(ctx.scratch, THROW, { tracker, x, y });
  };
  const recordSample = (ctx: GestureContext<TPose>): void => {
    const thrown = getScratch(ctx.scratch, THROW);
    if (!thrown) {
      startThrow(ctx);
      return;
    }
    const { worldX: x, worldY: y } = ctx.pointer;
    thrown.tracker.record(x - thrown.x, y - thrown.y, now());
    thrown.x = x;
    thrown.y = y;
  };

  const coasts = new Set<Coast>();

  /** Every dragged node's pose target, or null where the adapter has none for one of them. */
  const targetsOf = (ctx: GestureContext<TPose>): Map<string, Target<TPose>> | null => {
    const { adapter } = ctx;
    if (!adapter.poseTarget) return null;
    const targets = new Map<string, Target<TPose>>();
    for (const id of ctx.draggedIds) {
      if (!ctx.current.has(id)) continue;
      const target = adapter.getNode(id) && adapter.poseTarget(id, d);
      if (!target) return null;
      targets.set(id, target);
    }
    return targets;
  };

  return {
    onStart(ctx) {
      for (const coast of [...coasts]) {
        if (ctx.draggedIds.some((id) => coast.carries(id))) coast.stop();
      }
      startThrow(ctx);
    },
    onMove(ctx) {
      recordSample(ctx);
    },
    onEnd(ctx, end): Op[] | null | void {
      if (end.answered) return undefined;
      const thrown = getScratch(ctx.scratch, THROW);
      if (!thrown) return undefined;
      // Measured up to the release, so a pointer that came to rest before it throws nothing.
      const perMs = thrown.tracker.getVelocity(now());
      const vx = perMs.vx * 1000;
      const vy = perMs.vy * 1000;
      const speed = Math.hypot(vx, vy);
      if (!(speed > 0 && speed >= threshold)) return undefined;

      if (!ctx.draggedIds.some((id) => ctx.current.has(id))) return undefined;
      const args: CoastArgs<TPose> = {
        animator: opts.animator, ctx, vx, vy, friction, d, coasts,
        bounds: opts.bounds, boundary: opts.boundary ?? 'stop',
      };
      const targets = targetsOf(ctx);
      if (targets) coastOnTargets(args, targets);
      else coastByWrite(args);
      // The coast commits the flick itself, so the move action's own commit is suppressed.
      return null;
    },
  };
}
