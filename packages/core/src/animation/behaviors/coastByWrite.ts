import { createSetPoseOp } from 'core/ops/setPose';
import type { Op } from 'core/ops/types';
import { translatePoseViaDescriptor } from 'core/geometry/poseDescriptor';
import { samePoseValue, snapshotPose } from 'core/scene/poseSnapshot';
import type { AnimationHandle } from '@weasel-js/animator';
import { startWatched } from '../watchedStart';
import { poseKey } from '../poseHelpers';
import { coastKey, enterBounds, stepCorner, type Coast, type CoastArgs } from './coast';

interface Delta { x: number; y: number }

/** One node's way through the coast: its corner as the flick left it, and how the bounds hold it. */
interface Way<TPose> {
  /** Its release pose, brought inside the bounds. */
  start: TPose;
  /** That pose's corner, which the decay's travel is added to. */
  ox: number;
  oy: number;
  /** Where its corner is now. */
  x: number;
  y: number;
  /** An axis that met an edge under 'continue' stays on it. */
  fx: number | null;
  fy: number | null;
  /** Under 'stop', met an edge: it stays where it met it. */
  rest: boolean;
}

/**
 * A coast over an adapter with no pose targets: one decay of the flick's travel, written to
 * every node it carries each frame, through `previewPoses` where the adapter has it and
 * `setPose` where it does not. Nothing else animating a node adds to it.
 */
export function coastByWrite<TPose>(a: CoastArgs<TPose>): void {
  const { animator, ctx, d, bounds, coasts } = a;
  const adapter = ctx.adapter;
  const startPoses = new Map<string, TPose>(ctx.current);
  const ways = new Map<string, Way<TPose>>();
  for (const [id, release] of startPoses) {
    const o = d.getBounds(release);
    const e = enterBounds(bounds, o.x, o.y, a.vx, a.vy);
    ways.set(id, {
      start: e.x === o.x && e.y === o.y ? release : translatePoseViaDescriptor(release, e.x - o.x, e.y - o.y, d),
      ox: e.x, oy: e.y, x: e.x, y: e.y,
      fx: e.hitX ? e.x : null,
      fy: e.hitY ? e.y : null,
      rest: a.boundary === 'stop' && (e.hitX || e.hitY),
    });
  }
  /** Node `id`'s pose with its corner at `(x, y)`. */
  const poseAt = (w: Way<TPose>, x: number, y: number): TPose => translatePoseViaDescriptor(w.start, x - w.ox, y - w.oy, d);
  /** Writes straight to the document, unrecorded where the adapter can: the flick is recorded as one op at the end. */
  const write = (poses: Iterable<readonly [string, TPose]>): void => {
    const each = (): void => { for (const [id, pose] of poses) adapter.setPose(id, pose); };
    if (adapter.untracked) adapter.untracked(each);
    else each();
  };
  const show = (poses: Map<string, TPose | null>): void => {
    if (adapter.previewPoses) adapter.previewPoses(poses);
    else write([...poses].filter((e): e is [string, TPose] => e[1] !== null));
  };
  // What the scene held for each node right after the coast last wrote it.
  // A node that is gone, or reads back as anything else, has another
  // writer now, an undo or a delete, and leaves the coast unrecorded.
  // A dragged node with no release pose was never moved, so it neither rides nor holds up a 'stop'.
  const riding = new Set(ctx.draggedIds.filter((id) => startPoses.has(id)));
  const lastSeen = new Map<string, TPose>();
  /** Nodes another move has started on: it has them now, even one that writes nothing new yet. */
  const taken = new Set<string>();
  const stillOurs = (id: string): boolean => {
    return !taken.has(id) && lastSeen.has(id) && adapter.getNode(id) !== undefined
      && samePoseValue(lastSeen.get(id), adapter.getPose(id));
  };
  const unwatchStarts = animator.watch((event) => {
    if (event.type !== 'start' || event.animation.key === undefined) return;
    for (const id of riding) if (event.animation.key === poseKey(id)) taken.add(id);
  });
  const cancelKey = coastKey();
  const coast: Coast = {
    carries: (id) => riding.has(id),
    stop: (): void => {
      // Before the decay has answered with its handle, a start listener is the one stopping it.
      decayHandle?.cancel();
      commitFlick();
    },
  };
  coasts.add(coast);
  // Held from the release itself, so no frame paints the pre-drag pose
  // between the drag's preview going away and the first coast frame.
  show(new Map([...riding].map((id) => [id, ways.get(id)!.start] as const)));
  for (const id of riding) {
    if (adapter.getNode(id)) lastSeen.set(id, snapshotPose(adapter.getPose(id)));
  }
  let decayHandle: AnimationHandle | undefined;
  let unwatchDecay = (): void => {};
  // A decay ended from outside (cancelAll, an unmount, a start listener) halts the nodes where it left them.
  const watched = startWatched(animator, () => animator.decay<Delta>({
    from: { x: 0, y: 0 },
    velocity: { x: a.vx, y: a.vy },
    friction: a.friction,
    cancelKey,
    onTick: (delta) => {
      const frame = new Map<string, TPose | null>();
      for (const id of [...riding]) {
        if (!stillOurs(id)) {
          riding.delete(id);
          frame.set(id, null);
          continue;
        }
        const w = ways.get(id)!;
        if (!w.rest) {
          const step = stepCorner(bounds, a.boundary, w.x, w.y, w.fx ?? w.ox + delta.x, w.fy ?? w.oy + delta.y);
          w.x = step.x;
          w.y = step.y;
          if (a.boundary === 'stop') w.rest = step.hitX || step.hitY;
          else {
            if (step.hitX) w.fx = step.x;
            if (step.hitY) w.fy = step.y;
          }
        }
        frame.set(id, poseAt(w, w.x, w.y));
      }
      show(frame);
      for (const id of riding) lastSeen.set(id, snapshotPose(adapter.getPose(id)));
      if (riding.size === 0) {
        coasts.delete(coast);
        unwatchStarts();
        unwatchDecay();
        decayHandle?.cancel();
        return;
      }
      // Under 'stop', a node stays where it met an edge, and the coast ends once every node has.
      if (a.boundary === 'stop' && [...riding].every((id) => ways.get(id)!.rest)) coast.stop();
    },
  }), () => commitFlick());
  decayHandle = watched.handle;
  unwatchDecay = watched.unwatch;

  function commitFlick(): void {
    unwatchDecay();
    unwatchStarts();
    if (!coasts.delete(coast)) return;
    const ops: Op[] = [];
    const press: [string, TPose][] = [];
    const shown = new Map<string, TPose | null>();
    for (const id of riding) {
      shown.set(id, null);
      if (!stillOurs(id)) continue;
      const w = ways.get(id)!;
      const finalPose = poseAt(w, w.x, w.y);
      const from = ctx.origin.get(id) ?? startPoses.get(id)!;
      ops.push(createSetPoseOp<TPose>({ id, from, to: finalPose, label: 'flick' }));
      press.push([id, from]);
    }
    // The document first, so the preview never gives way to the pre-drag pose.
    if (ops.length > 0) {
      if (adapter.applyOps) {
        // Written frame by frame, the document already holds the rest pose, and a history that records the
        // change it sees would get nothing leading back to the press: put each node back where the drag began.
        if (!adapter.previewPoses) write(press);
        adapter.applyOps(ops, 'flick');
      } else if (adapter.previewPoses) for (const op of ops) op.apply(adapter);
    }
    adapter.previewPoses?.(shown);
  }
}
