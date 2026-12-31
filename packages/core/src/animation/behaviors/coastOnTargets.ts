import { createSetPoseOp } from 'core/ops/setPose';
import type { Op } from '@weasel-js/history';
import type { MovedNode } from 'interactions/gestures/types';
import type { Target, TargetAxes } from '@weasel-js/animator';
import type { AnimationHandle } from '@weasel-js/animator';
import { poseKey } from '../poseHelpers';
import { samePoseValue } from 'core/scene/poseWrites/poseSnapshot';
import { startWatched, type WatchedEnd } from '../watchedStart';
import { enterBounds, stepCorner, type Coast, type CoastArgs } from './coast';

/** A dragged root and the nodes following it: one way through the bounds, which they all travel. */
interface Group<TPose> {
  riders: Set<Rider<TPose>>;
  /** The root's world corner where the running decays started. */
  wx: number;
  wy: number;
  /** That corner as the last frame left it, where this frame's travel starts. */
  px: number;
  py: number;
  /** The world velocity the running decays started with. */
  vx: number;
  vy: number;
}

interface Rider<TPose> {
  id: string;
  target: Target<TPose>;
  group: Group<TPose>;
  /** How the pose's axes change per unit of world travel along x, and along y. */
  perX: number[];
  perY: number[];
  /** Its axes where its running decay started. */
  launchAxes: number[];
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
}

/** How far apart, on any axis, two poses may be and still be one the scene rounded. */
const ROUNDING = 0.5;

/** Whether `a` and `b` are the same pose, give or take the scene's rounding. */
function near<TPose>(ax: TargetAxes<TPose>, a: TPose, b: TPose): boolean {
  const x = ax.to(a);
  const y = ax.to(b);
  return x.length === y.length && x.every((v, i) => Math.abs(v - y[i]!) <= ROUNDING);
}

/** The axes of `r`'s pose after a world travel `(tx, ty)` from where its decay started. */
function axesAfter<TPose>(r: Rider<TPose>, tx: number, ty: number): number[] {
  return r.launchAxes.map((b, i) => b + tx * r.perX[i]! + ty * r.perY[i]!);
}

/** A world velocity as the rate of change of `r`'s pose. */
function rateOf<TPose>(r: Rider<TPose>, vx: number, vy: number): TPose {
  return r.target.axes.from(r.perX.map((x, i) => vx * x + vy * r.perY[i]!));
}

/**
 * The world travel since its decay started that puts `r`'s pose at `own`. A decay moves every axis
 * by one share of its velocity, so the travel is that share of the group's world velocity.
 */
function travelOf<TPose>(r: Rider<TPose>, own: TPose): [number, number] {
  const { vx, vy } = r.group;
  const at = r.target.axes.to(own);
  let along = 0;
  let size = 0;
  for (let i = 0; i < at.length; i++) {
    const v = vx * r.perX[i]! + vy * r.perY[i]!;
    along += (at[i]! - r.launchAxes[i]!) * v;
    size += v * v;
  }
  const share = size > 0 ? along / size : 0;
  return [vx * share, vy * share];
}

/** Ends `r`'s running decay as the coast's own doing, which its watch then lets pass. */
function endOwn<TPose>(r: Rider<TPose>): void {
  const h = r.handle;
  r.handle = null;
  r.run++;
  h?.cancel();
}

/** The flick's one transform per node still the coast's, each node's document put back where the drag began. */
function flickOps<TPose>(
  riders: Iterable<Rider<TPose>>,
  moved: ReadonlyMap<string, MovedNode<TPose>>,
  ours: (r: Rider<TPose>) => boolean,
): Op[] {
  const ops: Op[] = [];
  for (const r of riders) {
    if (!ours(r)) continue;
    const from = moved.get(r.id)?.origin ?? r.seen;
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
 * Each dragged root meets the bounds on its own, and the nodes following it stop and turn with it.
 */
export function coastOnTargets<TPose>(a: CoastArgs<TPose>, targets: ReadonlyMap<string, Target<TPose>>): void {
  const { animator, ctx, d, bounds, coasts, moved } = a;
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

  /** Starts `r` coasting at its group's velocity from `from`, or from its committed pose. */
  const launch = (r: Rider<TPose>, from: TPose | undefined): void => {
    const at = from ?? r.target.committed();
    r.launchAxes = r.target.axes.to(at);
    r.last = at;
    const run = ++r.run;
    let over = false;
    const decay = (): AnimationHandle => animator.decay<TPose>({
      target: r.target,
      from,
      velocity: rateOf(r, r.group.vx, r.group.vy),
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
  /** Takes `r` out of the coast. */
  const leave = (r: Rider<TPose>): void => {
    riders.delete(r.id);
    r.group.riders.delete(r);
  };

  /** Hands `r` to the move that interrupted its decay: that move owns the node and its record now. */
  const yielded = (r: Rider<TPose>): void => {
    leave(r);
    halted(r);
  };

  /**
   * Takes `r` out of the coast where another writer left its node. Where that writer is another
   * animation on the node, the node is still short of `left` by what the coast had traveled, at
   * `own`: a spring carries that to nothing from the coast's speed, joining the node's moves.
   */
  const drop = (r: Rider<TPose>, own: TPose): void => {
    const left = r.target.committed();
    const [tx, ty] = travelOf(r, own);
    leave(r);
    endOwn(r);
    r.target.commit(left);
    if (r.target.active && adapter.getNode(r.id) !== undefined) {
      animator.spring<TPose>({
        target: r.target,
        from: own,
        to: left,
        velocity: rateOf(r, r.group.vx - drag * tx, r.group.vy - drag * ty),
        cancelKey: poseKey(r.id),
        interrupt: false,
      });
    }
    halted(r);
  };

  /** The rider whose frames say where its group has traveled: the first still coasting. */
  const leadOf = (g: Group<TPose>): Rider<TPose> | undefined => {
    for (const r of g.riders) if (r.handle) return r;
    return undefined;
  };

  function tick(r: Rider<TPose>, own: TPose): void {
    if (!ours(r)) { drop(r, own); return; }
    r.last = own;
    const g = r.group;
    if (leadOf(g) !== r || !bounds) return;
    const [tx, ty] = travelOf(r, own);
    const cx = g.wx + tx;
    const cy = g.wy + ty;
    const step = stepCorner(bounds, a.boundary, g.px, g.py, cx, cy);
    g.px = cx;
    g.py = cy;
    if (!step.hitX && !step.hitY) return;
    // Under 'continue' an axis that met no edge keeps where the frame took it, at the speed it has there.
    const goes = a.boundary === 'continue';
    const vx = goes && !step.hitX ? g.vx - drag * tx : 0;
    const vy = goes && !step.hitY ? g.vy - drag * ty : 0;
    const sx = step.x - g.wx;
    const sy = step.y - g.wy;
    // Every node of the group goes where the root's first contact puts it; canceled, each commits
    // the pose it reached, which the contact then replaces.
    const coasting = [...g.riders].filter((m) => m.handle);
    for (const m of coasting) {
      endOwn(m);
      m.target.commit(m.target.axes.from(axesAfter(m, sx, sy)));
      m.seen = m.last = m.target.committed();
    }
    g.wx = g.px = step.x;
    g.wy = g.py = step.y;
    g.vx = vx;
    g.vy = vy;
    if (Math.hypot(vx, vy) > 0) for (const m of coasting) launch(m, undefined);
    else for (const m of coasting) halted(m);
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
          leave(r);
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
    const ops = flickOps(riders.values(), moved, ours);
    if (ops.length > 0) adapter.applyOps(ops, 'flick');
  }

  // Each root's way starts where the release left its world corner, brought inside the bounds: a
  // velocity component heading back in coasts in from the nearest edge, one heading out has met it.
  const groups = new Map<string, { group: Group<TPose>; shift: [number, number] }>();
  for (const [id, target] of targets) {
    const node = moved.get(id)!;
    let held = groups.get(node.root);
    if (!held) {
      const c = d.getBounds((moved.get(node.root) ?? node).world(0, 0));
      const e = enterBounds(bounds, c.x, c.y, a.vx, a.vy);
      const goes = a.boundary === 'continue' || (!e.hitX && !e.hitY);
      held = {
        group: {
          riders: new Set(), wx: e.x, wy: e.y, px: e.x, py: e.y,
          vx: goes && !e.hitX ? a.vx : 0,
          vy: goes && !e.hitY ? a.vy : 0,
        },
        shift: [e.x - c.x, e.y - c.y],
      };
      groups.set(node.root, held);
    }
    const ax = target.axes;
    const base = ax.to(node.stored(0, 0));
    const seen = target.committed();
    const r: Rider<TPose> = {
      id, target, group: held.group,
      perX: ax.to(node.stored(1, 0)).map((v, i) => v - base[i]!),
      perY: ax.to(node.stored(0, 1)).map((v, i) => v - base[i]!),
      launchAxes: base, seen, last: seen, taken: false, handle: null, run: 0,
    };
    riders.set(id, r);
    held.group.riders.add(r);
  }
  // Each starts from its release pose, which the document does not hold: the drag was a preview. A decay
  // canceled as it started (a canvas unloading on its start) halts its node; a cancel from outside
  // (cancelAll, an unmount, its `pose:<id>` key) commits the pose it reached, and the node halts there.
  for (const { group, shift } of groups.values()) {
    for (const r of [...group.riders]) {
      const from = moved.get(r.id)!.stored(shift[0], shift[1]);
      if (Math.hypot(group.vx, group.vy) > 0) {
        launch(r, from);
        continue;
      }
      // Heading out where it met an edge, it rests there at once.
      r.target.commit(from);
      r.seen = r.last = r.target.committed();
    }
  }
  launched = true;
  settleIfStill();
}
