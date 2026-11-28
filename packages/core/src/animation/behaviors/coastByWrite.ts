import { createSetPoseOp } from 'core/ops/setPose';
import type { Op } from 'core/ops/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { translatePoseViaDescriptor } from 'core/geometry/poseDescriptor';
import { clampCorner, coastKey, sameBounds, type Coast, type CoastArgs } from './coast';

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
  const show = (poses: Map<string, TPose | null>): void => {
    if (adapter.previewPoses) adapter.previewPoses(poses);
    else for (const [id, pose] of poses) if (pose !== null) adapter.setPose(id, pose);
  };
  // What the scene held for each node right after the coast last wrote it.
  // A node that is gone, or reads back as anything else, has another
  // writer now, an undo or a delete, and leaves the coast unrecorded.
  // A dragged node with no release pose was never moved, so it neither rides nor holds up a 'stop'.
  const riding = new Set(ctx.draggedIds.filter((id) => startPoses.has(id)));
  const lastSeen = new Map<string, Bounds>();
  for (const id of riding) {
    if (adapter.getNode(id)) lastSeen.set(id, d.getBounds(adapter.getPose(id)));
  }
  const stillOurs = (id: string): boolean => {
    const seen = lastSeen.get(id);
    return seen !== undefined && adapter.getNode(id) !== undefined
      && sameBounds(d.getBounds(adapter.getPose(id)), seen);
  };
  // Where each node was last put, which under bounds is not its start plus the decay's travel.
  const finalPositions = new Map<string, Delta>();
  /** Under 'stop', the nodes that have met an edge and stay where they met it. */
  const stopped = new Set<string>();
  const cancelKey = coastKey();
  const coast: Coast = {
    carries: (id) => riding.has(id),
    stop: (): void => {
      decayHandle.cancel();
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
  const decayHandle = animator.decay<Delta>({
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
      for (const id of riding) lastSeen.set(id, d.getBounds(adapter.getPose(id)));
      if (riding.size === 0) {
        coasts.delete(coast);
        unwatch();
        decayHandle.cancel();
        return;
      }
      // Under 'stop', a node stays where it met an edge, and the coast ends once every node has.
      if (a.boundary === 'stop' && [...riding].every((id) => stopped.has(id))) coast.stop();
    },
    onDone: () => {
      commitFlick();
    },
  });
  // A decay canceled from outside (cancelAll, an unmount) halts the nodes where it left them.
  const unwatch = animator.watch((event) => {
    if ((event.type === 'cancel' || event.type === 'interrupt') && event.animation.id === decayHandle.id) commitFlick();
  });

  function commitFlick(): void {
    unwatch();
    if (!coasts.delete(coast)) return;
    const ops: Op[] = [];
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
    }
    // The document first, so the preview never gives way to the pre-drag pose.
    if (ops.length > 0) {
      if (adapter.applyOps) adapter.applyOps(ops, 'flick');
      else if (adapter.previewPoses) for (const op of ops) op.apply(adapter);
    }
    adapter.previewPoses?.(shown);
  }
}
