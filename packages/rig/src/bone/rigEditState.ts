import type { Skeleton, Skin } from '@weasel-js/animator';
import { createEmitter } from '@weasel-js/registry';
import type { NodeId } from '@weasel-js/routing';
import type { PaintedSkins } from '@weasel-js/core';

/** What the bone and weight tools share between gestures: the joint they act on, and the
 *  weights a stroke has painted and not yet written. */
export interface RigEditState extends PaintedSkins {
  /** The active joint's name, or `null`. */
  active(): string | null;
  /** The rig node the active joint was picked on, or `null` when it names a joint on whichever rig the tools act on. */
  activeRig?(): NodeId | null;
  /** Make `joint` the active one, picked on the rig node `rig`. */
  setActive(joint: string | null, rig?: NodeId | null): void;
  /** Weights a stroke of the weight tool has painted and not yet written, by node. Empty
   *  between strokes. `useRigNode` given this state as `painting` binds them as they change. */
  painted(): ReadonlyMap<NodeId, Skin>;
  /** Replace the painted weights; `null` empties them. */
  paint(next: ReadonlyMap<NodeId, Skin> | null): void;
  /** Notified when the active joint or the painted weights change. Returns an unsubscribe. */
  listen(fn: () => void): () => void;
}

const NONE: ReadonlyMap<NodeId, Skin> = new Map();

/** A `RigEditState` with no joint active. Hand one to both tools so a joint picked with the
 *  bone tool is the one the weight tool paints. */
export function createRigEditState(): RigEditState {
  let active: string | null = null;
  let activeRig: NodeId | null = null;
  let painted = NONE;
  const changed = createEmitter();
  return {
    active: () => active,
    activeRig: () => activeRig,
    setActive(joint, rig = null) {
      const on = joint === null ? null : rig;
      if (joint === active && on === activeRig) return;
      active = joint;
      activeRig = on;
      changed.emit();
    },
    painted: () => painted,
    paint(next) {
      if ((next ?? NONE) === painted) return;
      painted = next ?? NONE;
      changed.emit();
    },
    listen: changed.subscribe,
  };
}

/** The active joint, when it was picked on the rig node `rig` or on no rig in particular, and `skeleton` (when
 *  given) names it; else `null`. */
export function activeJointIn(state: RigEditState, rig: NodeId | undefined, skeleton?: Skeleton): string | null {
  const name = state.active();
  const on = state.activeRig?.() ?? null;
  if (name === null || rig === undefined || (on !== null && on !== rig)) return null;
  return !skeleton || skeleton.joints.some((j) => j.name === name) ? name : null;
}
