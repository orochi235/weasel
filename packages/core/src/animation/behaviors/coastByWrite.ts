import { createSetPoseOp } from 'core/ops/setPose';
import type { Op } from '@weasel-js/history';
import { samePoseValue, snapshotPose } from 'core/scene/poseWrites/poseSnapshot';
import type { AnimationHandle } from '@weasel-js/animator';
import { startWatched } from '../watchedStart';
import { poseKey } from '../poseHelpers';
import { coastKey, enterBounds, stepCorner, type Coast, type CoastArgs } from './coast';

interface Delta { x: number; y: number }

/** One dragged root's way through the coast, which every node following it shares. */
interface Way {
  /** The root's world corner where the release left it, which the travel is measured from. */
  cx: number;
  cy: number;
  /** That corner brought inside the bounds, which the decay's travel is added to. */
  ox: number;
  oy: number;
  /** Where the corner is now. */
  x: number;
  y: number;
  /** An axis that met an edge under 'continue' stays on it. */
  fx: number | null;
  fy: number | null;
  /** Under 'stop', met an edge: it stays where it met it. */
  rest: boolean;
}

/**
 * A coast over an adapter with no pose targets: one decay of the flick's world travel, written to
 * every node it carries each frame, through `previewPoses` where the adapter has it and `setPose`
 * where it does not. Each dragged root meets the bounds on its own, and the nodes following it
 * take its travel. Nothing else animating a node adds to it.
 */
export function coastByWrite<TPose>(a: CoastArgs<TPose>): void {
  const { animator, ctx, d, bounds, coasts, moved } = a;
  const adapter = ctx.adapter;
  const ways = new Map<string, Way>();
  for (const node of moved.values()) {
    if (ways.has(node.root)) continue;
    const root = moved.get(node.root) ?? node;
    const c = d.getBounds(root.world(0, 0));
    const e = enterBounds(bounds, c.x, c.y, a.vx, a.vy);
    ways.set(node.root, {
      cx: c.x, cy: c.y, ox: e.x, oy: e.y, x: e.x, y: e.y,
      fx: e.hitX ? e.x : null,
      fy: e.hitY ? e.y : null,
      rest: a.boundary === 'stop' && (e.hitX || e.hitY),
    });
  }
  /** Node `id`'s pose where its root's way has it now. */
  const poseOf = (id: string): TPose => {
    const node = moved.get(id)!;
    const w = ways.get(node.root)!;
    return node.stored(w.x - w.cx, w.y - w.cy);
  };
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
  const riding = new Set(moved.keys());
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
  show(new Map([...riding].map((id) => [id, poseOf(id)] as const)));
  for (const id of riding) {
    if (adapter.getNode(id)) lastSeen.set(id, snapshotPose(adapter.getPose(id)));
  }
  /** The roots some node still rides with. */
  const roots = (): Set<string> => new Set([...riding].map((id) => moved.get(id)!.root));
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
        if (stillOurs(id)) continue;
        riding.delete(id);
        frame.set(id, null);
      }
      for (const root of roots()) {
        const w = ways.get(root)!;
        if (w.rest) continue;
        const step = stepCorner(bounds, a.boundary, w.x, w.y, w.fx ?? w.ox + delta.x, w.fy ?? w.oy + delta.y);
        w.x = step.x;
        w.y = step.y;
        if (a.boundary === 'stop') w.rest = step.hitX || step.hitY;
        else {
          if (step.hitX) w.fx = step.x;
          if (step.hitY) w.fy = step.y;
        }
      }
      for (const id of riding) frame.set(id, poseOf(id));
      show(frame);
      for (const id of riding) lastSeen.set(id, snapshotPose(adapter.getPose(id)));
      if (riding.size === 0) {
        coasts.delete(coast);
        unwatchStarts();
        unwatchDecay();
        decayHandle?.cancel();
        return;
      }
      // Under 'stop', a root and what follows it stay where it met an edge, and the coast ends once every root has.
      if (a.boundary === 'stop' && [...roots()].every((root) => ways.get(root)!.rest)) coast.stop();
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
      const from = moved.get(id)!.origin;
      ops.push(createSetPoseOp<TPose>({ id, from, to: poseOf(id), label: 'flick' }));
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
