import { createSetPoseOp } from 'core/ops/setPose';
import type { Op } from 'core/ops/types';
import { translatePoseViaDescriptor, type PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { Target, TargetAxes } from '@weasel-js/animator';
import type { AnimationHandle, Animator } from '@weasel-js/animator';
import { poseKey } from '../poseHelpers';
import { samePoseValue } from 'core/scene/poseSnapshot';
import { startWatched, type WatchedEnd } from '../watchedStart';
import { enterBounds, stepCorner, type Coast, type CoastArgs } from './coast';

interface Rider<TPose> {
  id: string;
  target: Target<TPose>;
  /** The committed pose as the coast last left it. Anything else there is another writer's. */
  seen: TPose;
  /** Null once this node has stopped. */
  handle: AnimationHandle | null;
  /** Where its decay last had the node: its last tick, or where it started before one. */
  last: TPose;
  /** Set once another animation starts on the node: it has taken the node, and the next frame lets it go. */
  taken: boolean;
  /** Counts its launches and the coast's own ends of them, so the end of a decay the coast replaced or ended itself is not heard as another's. */
  run: number;
  /** The corner and velocity its running decay started with. */
  startX: number;
  startY: number;
  /** Its corner as the last frame left it, where this frame's travel starts. */
  cornerX: number;
  cornerY: number;
  vx: number;
  vy: number;
}

/** A world velocity as the rate of change of a pose at `at`. */
function poseVelocity<TPose>(
  ax: TargetAxes<TPose>,
  d: PoseDescriptor<TPose>,
  at: TPose,
  vx: number,
  vy: number,
): TPose {
  const base = ax.to(at);
  const alongX = ax.to(translatePoseViaDescriptor(at, 1, 0, d));
  const alongY = ax.to(translatePoseViaDescriptor(at, 0, 1, d));
  return ax.from(base.map((b, i) => vx * (alongX[i]! - b) + vy * (alongY[i]! - b)));
}

/** How far apart, on any axis, two poses may be and still be one the scene rounded. */
const ROUNDING = 0.5;

/** Whether `a` and `b` are the same pose, give or take the scene's rounding. */
function near<TPose>(ax: TargetAxes<TPose>, a: TPose, b: TPose): boolean {
  const x = ax.to(a);
  const y = ax.to(b);
  return x.length === y.length && x.every((v, i) => Math.abs(v - y[i]!) <= ROUNDING);
}

/** Ends `r`'s running decay as the coast's own doing, which its watch then lets pass. */
function endOwn<TPose>(r: Rider<TPose>): void {
  const h = r.handle;
  r.handle = null;
  r.run++;
  h?.cancel();
}

/** Springs `r`'s node from `own` to `left`, joining the moves on it, at the speed its coast had left. */
function springRest<TPose>(
  animator: Animator,
  d: PoseDescriptor<TPose>,
  drag: number,
  r: Rider<TPose>,
  own: TPose,
  left: TPose,
): void {
  const moved = d.getBounds(left);
  const was = d.getBounds(r.seen);
  const corner = d.getBounds(own);
  const vx = r.vx - drag * (corner.x - (moved.x - was.x) - r.startX);
  const vy = r.vy - drag * (corner.y - (moved.y - was.y) - r.startY);
  animator.spring<TPose>({
    target: r.target,
    from: own,
    to: left,
    velocity: poseVelocity(r.target.axes, d, own, vx, vy),
    cancelKey: poseKey(r.id),
    interrupt: false,
  });
}

/** The flick's one transform per node still the coast's, each node's document put back where the drag began. */
function flickOps<TPose>(
  riders: Iterable<Rider<TPose>>,
  origin: ReadonlyMap<string, TPose>,
  ours: (r: Rider<TPose>) => boolean,
): Op[] {
  const ops: Op[] = [];
  for (const r of riders) {
    if (!ours(r)) continue;
    const from = origin.get(r.id) ?? r.seen;
    const to = r.target.committed();
    // A scene records the write it sees, not an op's `from`, so the document goes back first.
    r.target.commit(from);
    ops.push(createSetPoseOp<TPose>({ id: r.id, from, to, label: 'flick' }));
  }
  return ops;
}

/**
 * A coast on each node's own pose target: a decay per node, so anything else animating the
 * node adds to it. The document keeps the pre-drag pose while the node travels, takes the
 * pose it stops at, and the flick is recorded as one transform once every node has stopped.
 */
export function coastOnTargets<TPose>(a: CoastArgs<TPose>, targets: ReadonlyMap<string, Target<TPose>>): void {
  const { animator, ctx, d, bounds, coasts } = a;
  const adapter = ctx.adapter;
  // Speed lost per unit traveled: an exponential coast's velocity is its first less this times
  // how far it has gone, which is how a node stopped at an edge knows what speed it has left.
  const drag = -Math.log(a.friction);
  const riders = new Map<string, Rider<TPose>>();

  const ours = (r: Rider<TPose>): boolean =>
    !r.taken && adapter.getNode(r.id) !== undefined && samePoseValue(r.seen, r.target.committed());
  /** The rider whose decay is starting now: its start event comes before its handle does. */
  let launching: Rider<TPose> | null = null;
  // A move started on a coasting node takes it, even one to where the node already stands, which
  // changes nothing committed: a tween back to where the drag began.
  const unwatchStarts = animator.watch((event) => {
    if (event.type !== 'start' || event.animation.key === undefined) return;
    for (const r of riders.values()) {
      if (event.animation.key !== poseKey(r.id)) continue;
      // The first start on the node while its decay is launching is that decay's own.
      if (r === launching) launching = null;
      else r.taken = true;
    }
  });

  const launch = (r: Rider<TPose>, from: TPose | undefined, vx: number, vy: number): void => {
    const at = from ?? r.target.committed();
    const velocity = poseVelocity(r.target.axes, d, at, vx, vy);
    const corner = d.getBounds(at);
    r.startX = r.cornerX = corner.x;
    r.startY = r.cornerY = corner.y;
    r.vx = vx;
    r.vy = vy;
    r.last = at;
    const run = ++r.run;
    let over = false;
    const decay = (): AnimationHandle => animator.decay<TPose>({
      target: r.target,
      from,
      velocity,
      friction: a.friction,
      cancelKey: poseKey(r.id),
      interrupt: false,
      onTick: (own) => tick(r, own),
    });
    const ended = (how: WatchedEnd): void => {
      over = true;
      if (r.run !== run) return;
      r.run++;
      // One interrupted by a move claiming the key leaves the node to that move; any other end halts it there.
      if (how === 'interrupt') yielded(r);
      else halted(r, how !== 'end');
    };
    // Heard however it ends, a start listener's cancel included, which comes before the handle does.
    const outer = launching;
    launching = r;
    let started: { handle: AnimationHandle };
    try {
      started = startWatched(animator, decay, ended);
    } finally {
      launching = outer;
    }
    if (!over && r.run === run) r.handle = started.handle;
  };

  /** Whether every rider has been launched: until then, one that stops does not end the flick. */
  let launched = false;
  /**
   * Notes `r` stopped. A decay that ran to its end left the node where it is; one ended any other way
   * committed where it was only if no one else had written the node, so the pose is the coast's only
   * where the decay last had it, give or take the scene's rounding.
   */
  const halted = (r: Rider<TPose>, ended = false): void => {
    r.handle = null;
    const committed = r.target.committed();
    if (!ended || near(r.target.axes, committed, r.last)) r.seen = committed;
    settleIfStill();
  };
  /** Records the flick once every rider has stopped. */
  const settleIfStill = (): void => {
    if (!launched) return;
    for (const other of riders.values()) if (other.handle) return;
    commitFlick();
  };

  /** Hands `r` to the move that interrupted its decay: that move owns the node and its record now. */
  const yielded = (r: Rider<TPose>): void => {
    riders.delete(r.id);
    halted(r);
  };

  /**
   * Takes `r` out of the coast where another writer left its node. Where that writer is another
   * animation on the node, the node is still short of `left` by what the coast had traveled, at
   * `own`: a spring carries that to nothing from the coast's speed, joining the node's moves.
   */
  const drop = (r: Rider<TPose>, own: TPose): void => {
    const left = r.target.committed();
    riders.delete(r.id);
    endOwn(r);
    r.target.commit(left);
    if (r.target.active && adapter.getNode(r.id) !== undefined) springRest(animator, d, drag, r, own, left);
    halted(r);
  };

  function tick(r: Rider<TPose>, own: TPose): void {
    if (!ours(r)) { drop(r, own); return; }
    r.last = own;
    const corner = d.getBounds(own);
    const step = stepCorner(bounds, a.boundary, r.cornerX, r.cornerY, corner.x, corner.y);
    r.cornerX = corner.x;
    r.cornerY = corner.y;
    if (!step.hitX && !step.hitY) return;
    // Under 'continue' an axis that met no edge keeps where the frame took it, at the speed it has there.
    const goes = a.boundary === 'continue';
    const vx = goes && !step.hitX ? r.vx - drag * (corner.x - r.startX) : 0;
    const vy = goes && !step.hitY ? r.vy - drag * (corner.y - r.startY) : 0;
    // Canceled, it commits the pose it reached; the first contact is where it belongs.
    endOwn(r);
    r.target.commit(translatePoseViaDescriptor(r.target.committed(), step.x - corner.x, step.y - corner.y, d));
    r.seen = r.target.committed();
    if (Math.hypot(vx, vy) > 0) launch(r, undefined, vx, vy);
    else halted(r);
  }

  const coast: Coast = {
    carries: (id) => riders.has(id),
    stop: (): void => {
      // Canceled from outside (cancelAll, unmount), it stopped long ago and somewhere else.
      if (![...riders.values()].some((r) => r.handle)) {
        coasts.delete(coast);
        unwatchStarts();
        return;
      }
      for (const r of [...riders.values()]) {
        // One stopped already keeps the pose it stopped at as its own: an edit since is another writer's.
        if (!r.handle) continue;
        // Another writer has the node, an undo before the next frame: it leaves as on a frame, with no travel.
        if (!ours(r)) {
          const left = r.target.committed();
          riders.delete(r.id);
          endOwn(r);
          r.target.commit(left);
          continue;
        }
        endOwn(r);
        r.seen = r.target.committed();
      }
      commitFlick();
    },
  };
  coasts.add(coast);
  function commitFlick(): void {
    unwatchStarts();
    if (!coasts.delete(coast) || !adapter.applyOps) return;
    const ops = flickOps(riders.values(), ctx.origin, ours);
    if (ops.length > 0) adapter.applyOps(ops, 'flick');
  }

  for (const [id, target] of targets) {
    const seen = target.committed();
    riders.set(id, {
      id, target, seen, last: seen, taken: false, handle: null, run: 0, startX: 0, startY: 0, cornerX: 0, cornerY: 0, vx: 0, vy: 0,
    });
  }
  // Each starts from its release pose, which the document does not hold: the drag was a preview. A decay
  // canceled as it started (a canvas unloading on its start) halts its node; a cancel from outside
  // (cancelAll, an unmount, its `pose:<id>` key) commits the pose it reached, and the node halts there.
  for (const r of [...riders.values()]) {
    const release = ctx.current.get(r.id)!;
    // Released outside the bounds, it starts on the nearest edge, and coasts in along an axis heading in.
    const o = d.getBounds(release);
    const e = enterBounds(bounds, o.x, o.y, a.vx, a.vy);
    const from = e.x === o.x && e.y === o.y ? release : translatePoseViaDescriptor(release, e.x - o.x, e.y - o.y, d);
    const goes = a.boundary === 'continue' || (!e.hitX && !e.hitY);
    const vx = goes && !e.hitX ? a.vx : 0;
    const vy = goes && !e.hitY ? a.vy : 0;
    if (Math.hypot(vx, vy) > 0) {
      launch(r, from, vx, vy);
      continue;
    }
    // Heading out where it met an edge, it rests there at once.
    r.target.commit(from);
    r.seen = r.last = r.target.committed();
  }
  launched = true;
  settleIfStill();
}
