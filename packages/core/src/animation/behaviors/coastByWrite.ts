import { createSetPoseOp } from 'core/ops/setPose';
import type { Op } from 'core/ops/types';
import { translatePoseViaDescriptor } from 'core/geometry/poseDescriptor';
import { samePoseValue, snapshotPose } from 'core/scene/poseSnapshot';
import type { AnimationHandle } from '@weasel-js/animator';
import { startWatched } from '../watchedStart';
import { poseKey } from '../poseHelpers';
import { clampCorner, coastKey, type Coast, type CoastArgs } from './coast';

interface Delta { x: number; y: number }

/**
 * A coast over an adapter with no pose targets: one decay of the flick's travel, written to
 * every node it carries each frame, through `previewPoses` where the adapter has it and
 * `setPose` where it does not. Nothing else animating a node adds to it.
 */
export function coastByWrite<TPose>(a: CoastArgs<TPose>): void {
  const { animator, ctx, d, bounds, coasts } = a;
  const adapter = ctx.adapter;
  const startPoses = new Map<string, TPose>(ctx.current);
  let lastValue: Delta = { x: 0, y: 0 };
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
  // Where each node was last put, which under bounds is not its start plus the decay's travel.
  const finalPositions = new Map<string, Delta>();
  /** Under 'stop', the nodes that have met an edge and stay where they met it. */
  const stopped = new Set<string>();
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
  show(new Map([...riding].flatMap((id) => {
    const start = startPoses.get(id);
    return start === undefined ? [] : [[id, start] as const];
  })));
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
      lastValue = delta;
      const frame = new Map<string, TPose | null>();
      for (const id of [...riding]) {
        if (!stillOurs(id)) {
          riding.delete(id);
          frame.set(id, null);
          continue;
        }
        const start = startPoses.get(id)!;
        const o = d.getBounds(start);
        const held = stopped.has(id) ? finalPositions.get(id) : undefined;
        const { nx, ny, hitX, hitY } = held
          ? { nx: held.x, ny: held.y, hitX: false, hitY: false }
          : clampCorner(bounds, o.x + delta.x, o.y + delta.y);
        if (a.boundary === 'stop' && (hitX || hitY)) stopped.add(id);
        finalPositions.set(id, { x: nx, y: ny });
        frame.set(id, translatePoseViaDescriptor(start, nx - o.x, ny - o.y, d));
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
      if (a.boundary === 'stop' && [...riding].every((id) => stopped.has(id))) coast.stop();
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
      const start = startPoses.get(id)!;
      const o = d.getBounds(start);
      const fp = finalPositions.get(id) ?? { x: o.x + lastValue.x, y: o.y + lastValue.y };
      const finalPose = translatePoseViaDescriptor(start, fp.x - o.x, fp.y - o.y, d);
      const from = ctx.origin.get(id) ?? start;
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
