import { rebaseLocalPose, type PoseAdapter, type PoseComposition } from '@weasel-js/core/engine';
import type { Op } from '@weasel-js/history';
import * as ops from '@weasel-js/core/ops';

/** A world-posed transform op as one in its node's stored frame: `to` under `toParent`, and `from` the
 *  node's stored pose `stored`, which an undo puts back. Any other op is returned as it is. `null` when
 *  `toParent`'s frame is singular and the op cannot keep its pose. */
export function rebaseTransformOp(
  op: Op,
  adapter: PoseAdapter<unknown>,
  pc: PoseComposition<unknown>,
  stored: unknown,
  toParent: string | null,
): Op | null {
  if (op.name !== 'transform') return op;
  const a = op.args as { id: string; from: unknown; to: unknown; label?: string; coalesceKey?: string };
  const to = rebaseLocalPose(adapter, a.to, toParent, pc.compose, pc.decompose);
  if (to === null) return null;
  return ops.setPose<unknown>({
    id: a.id,
    from: stored,
    to,
    label: a.label,
    coalesceKey: a.coalesceKey,
  });
}
