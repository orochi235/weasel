/**
 * Geometric constraints on a path's anchors and the solver that keeps them.
 *
 * @packageDocumentation
 */

export {
  constraintAnchors, constraintFits, mapConstraintAnchors,
  type AnchorPair, type PathConstraint, type PathConstraintKind,
} from './types';
export type { ConstraintProjection, ConstraintProjections } from './projection';
export { solveConstraints, type SolveConstraintsOptions, type SolveConstraintsResult } from './solve';
export { CONSTRAINT_TOLERANCE, unsatisfiedConstraints, type UnsatisfiedConstraintsOptions } from './check';
export {
  conflictingPathConstraints, constraintFitsPaths, unsatisfiedPathConstraints,
  type ConflictingPathConstraintsOptions, type UnsatisfiedPathConstraintsOptions,
} from './pathsCheck';
export { constraintApplies, type ConstraintPoint, type HandleRef } from './points';
export {
  anchorsBefore, pathAnchorPoints, segmentBetween, solvePathConstraints, withAnchorPoints,
  type SolvePathConstraintsResult,
} from './pathConstraints';
export { remapConstraints } from './remap';
export {
  constrainPathEdit, constrainPathsEdit,
  type ConstrainPathEditOptions, type ConstrainedPathEdit, type ConstrainedPathsEdit, type PathLink, type PathsEditItem,
} from './pathsEdit';
export { conflictingConstraints, type ConflictingConstraintsOptions } from './conflicts';
