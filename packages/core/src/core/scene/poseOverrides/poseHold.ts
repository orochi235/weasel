import type { ProposedNode } from '@weasel-js/routing';
import type { NodeId, PoseHold, PoseOverride, PoseOverrides, ShownOverride } from '../types';

/** The table methods a hold writes through. `set` and `clear` need not
 *  notify: the hold's `commit` closes each frame. */
type HoldTable<TPose, TData> = Pick<PoseOverrides<TPose, TData>, 'set' | 'has' | 'ids' | 'clear' | 'commit'> & {
  /** Replace what this hold proposes, `NONE_PROPOSED` for nothing; like the rest, without a notice. */
  propose(nodes: readonly ProposedNode[]): void;
};

/** A hold or a table with nothing proposed. */
export const NONE_PROPOSED: readonly ProposedNode[] = Object.freeze([]);

/** Build the {@link PoseHold} a table hands out from `hold()`. `pliesOf`
 *  answers a node's plies, bottom first. */
export function createPoseHold<TPose, TData = unknown>(
  table: HoldTable<TPose, TData>,
  pliesOf: (id: NodeId) => readonly PoseOverride<TPose, TData>[] | undefined,
): PoseHold<TPose, TData> {
  /** The entry published per id, held by reference so a frame mutates it in place. */
  const held = new Map<NodeId, PoseOverride<TPose, TData>>();
  const seen = new Set<NodeId>();
  let proposing = false;
  const propose = (nodes: readonly ProposedNode[]): void => {
    if (nodes.length === 0 && !proposing) return;
    proposing = nodes.length > 0;
    table.propose(nodes);
  };

  const publish = (frame: Iterable<readonly [NodeId, ShownOverride<TPose, TData>]>, proposed: readonly ProposedNode[] = NONE_PROPOSED): void => {
    const staged = Array.from(frame, ([id, { pose, data, hidden }]) => [id, { pose, data, hidden }] as const);
    seen.clear();
    for (const [id, shown] of staged) {
      seen.add(id);
      const existing = held.get(id);
      if (existing) {
        existing.pose = shown.pose;
        existing.data = shown.data;
        if (shown.hidden === undefined) delete existing.hidden;
        else existing.hidden = shown.hidden;
        // The table drops a node's plies on its own when the node goes; put back the node, and the frame goes back too.
        if (!table.has(id, existing)) table.set(id, existing);
        continue;
      }
      const entry: PoseOverride<TPose, TData> = { pose: shown.pose, data: shown.data, ...(shown.hidden === undefined ? {} : { hidden: shown.hidden }) };
      held.set(id, entry);
      table.set(id, entry);
    }
    for (const [id, entry] of held) {
      if (seen.has(id)) continue;
      held.delete(id);
      table.clear(id, entry);
    }
    propose(proposed);
    table.commit();
  };

  return {
    set(poses) {
      publish(mapped(poses));
    },
    show: publish,
    others() {
      const out = new Map<NodeId, TPose>();
      for (const id of table.ids()) {
        const stack = pliesOf(id) ?? [];
        const mine = held.get(id);
        for (let k = stack.length - 1; k >= 0; k--) {
          const entry = stack[k]!;
          if (entry === mine || entry.pose === undefined) continue;
          out.set(id, entry.pose);
          break;
        }
      }
      return out;
    },
    drop() {
      if (held.size === 0 && !proposing) return;
      propose(NONE_PROPOSED);
      for (const [id, entry] of held) table.clear(id, entry);
      held.clear();
      table.commit();
    },
  };
}

function* mapped<TPose, TData>(poses: Iterable<readonly [NodeId, TPose]>): Iterable<readonly [NodeId, ShownOverride<TPose, TData>]> {
  for (const [id, pose] of poses) yield [id, { pose }];
}
