import { framedBounds, sameValue } from '@weasel-js/core';
import { composesFrames, translatePoseViaDescriptor, type PoseComposition, type PoseDescriptor } from '@weasel-js/core/engine';

/** Whether `a` and `b` are the same but for rounding. */
export const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

/** One node's move from a pose to another in one space, as its descriptor `d` measures them. */
export interface PoseStep {
  readonly from: unknown;
  readonly to: unknown;
  readonly d: PoseDescriptor<unknown>;
}

/** Whether `step` does more than translate: turns, resizes, or shears. */
export function reshapes({ from, to, d }: PoseStep): boolean {
  const a = framedBounds(from, d);
  const b = framedBounds(to, d);
  return !near(a.width, b.width) || !near(a.height, b.height) || !near(a.rotation ?? 0, b.rotation ?? 0)
    || !sameValue(a.transform, b.transform);
}

/** `pose`, in `step`'s space and measured by `d`, kept where it is on the node `step` moves. Where poses do not
 *  compose, or `step` starts singular, it is translated as far. */
export function movedAlong(pc: PoseComposition<unknown>, step: PoseStep, pose: unknown, d: PoseDescriptor<unknown>): unknown {
  const on = composesFrames(pc) && reshapes(step) ? pc.decompose(step.from, pose) : null;
  if (on !== null) return pc.compose(step.to, on);
  const a = step.d.getBounds(step.from);
  const b = step.d.getBounds(step.to);
  return b.x === a.x && b.y === a.y ? pose : translatePoseViaDescriptor(pose, b.x - a.x, b.y - a.y, d);
}
