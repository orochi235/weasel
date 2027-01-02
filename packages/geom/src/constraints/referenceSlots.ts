import type { PathConstraint } from './types';

export interface ReferenceSlots {
  byAnchor: ReadonlyMap<number, number>;
  ambiguous: boolean;
}

const namedSlots = new WeakMap<PathConstraint, ReferenceSlots>();

/** The reference slots a constraint named before its path anchors were aliased. */
export function referenceSlots(constraint: PathConstraint): ReferenceSlots | undefined {
  return namedSlots.get(constraint);
}

export function setReferenceSlots(constraint: PathConstraint, slots: ReferenceSlots): void {
  namedSlots.set(constraint, slots);
}

export function fixedReferenceSlot(constraint: PathConstraint & { anchor: number }): number {
  return referenceSlots(constraint)?.byAnchor.get(constraint.anchor) ?? constraint.anchor;
}
