import { dropOpsFor, type DropTarget, type LayoutDrop, type LayoutSnap, type LayoutStrategy } from '@weasel-js/core';
import { noSnap } from '../snaps';

/** Options for `freeform`. */
export interface FreeformOptions<TPose> {
  snap?: LayoutSnap<TPose>;
}

/** The lead on `target`, and every other member where the drag put it. */
function landed<TPose>(drop: LayoutDrop<TPose>, target: DropTarget<TPose> | null): Map<string, TPose> {
  const out = new Map<string, TPose>(drop.members.map((m) => [m.id, m.pose]));
  const lead = drop.members[0];
  if (lead && target) out.set(lead.id, target.pose);
  return out;
}

/**
 * Identity layout: each child stays where it's stored, no reflow, no drop
 * targets. `snap` is accepted for API symmetry — overrides take effect only
 * if a caller wires up an external drop-target source, since `getDropTargets`
 * returns empty by default.
 */
export function freeform<TPose>(opts: FreeformOptions<TPose> = {}): LayoutStrategy<TPose> {
  const snap = opts.snap ?? noSnap<TPose>();

  return {
    snap,

    childPoses(_container, children) {
      const out = new Map<string, TPose>();
      for (const c of children) out.set(c.id, c.pose);
      return out;
    },

    getDropTargets() {
      return [];
    },

    reflowPoses: (_container, _children, drop, target) => landed(drop, target),

    commitDrop: (_container, children, drop, target) =>
      dropOpsFor(children, drop, landed(drop, target), { drop: 'Drop', shift: 'Drop' }),
  };
}
