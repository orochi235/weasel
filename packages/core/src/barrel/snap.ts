// ─── Snap sources and sessions ───
export type {
  SnapBegin, SnapConstrain, SnapMods, SnapOutcome, SnapResizeBox, SnapSession,
} from '../interactions/actions/depTypes/snapDep';
export type {
  AngleCandidate, AngleCollect, Locus, SceneCanvasSnap, SnapCollect, SnapFrame, SnapGesture, SnapMark,
  SnapAnchors, SnapDetail, SnapMarks, SnapProbeAt, SnapReadoutStyle, SnapSide, SnapSource, SourceCandidate,
} from '../domains/snap/types';
export { createSnapDetail } from '../domains/snap/detail';
export { createSnapReach2d, type SnapExtent, type SnapReach } from '../domains/snap/reach';
export { SNAP_ANGLE_STEP, SNAP_AXIS_STEP, SNAP_ROLE_MODS, SNAP_ROLES, snapMods } from '../domains/snap/roles';
export { createSpanSnap, type SpanSnap } from '../domains/snap/spanSnap';
export { createSnapOutcomeStore, type SnapOutcomeStore, type SnapOutcomeWriter } from '../domains/snap/outcomeStore';
export {
  assertSnapSourceIds, gatherSnapCandidates, resolveHolding, resolvedSnapMarks, snapSourcesFor,
  type GatherSnapOptions, type GatheredCandidate, type SnapCandidateMark,
} from '../domains/snap/gather';
export { pointSnap, type PointSnap } from '../domains/snap/pointSnap';
export { stepAngles } from '../domains/snap/stepAngles';
export { useSnapSource } from '../domains/snap/registry';
export { rotationSnapSource } from '../domains/snap/rotationSource';
export { pathSnapSource, type PathSnapSourceOptions } from '../domains/paths/pathSnap/pathSnapSource';
export { DEFAULT_SNAP_PX, createBareSnapSession } from '../domains/snap/session2d';
export { createPointerSnapSession, type PointerSnapOptions } from '../domains/snap/pointerSession';
export { createSnapReadoutLayer } from '../domains/snap/readoutLayer';
export { measuredSegmentCommands, pillCommands, tickedSegment } from '../domains/snap/readoutDraw';
export type { SnapReadoutDep } from '../domains/snap/readoutDep';

// Types the signatures above name from sibling packages, so a consumer names them from core too.
export type { Flat, ProbeRole, SnapCandidate, SnapResolution, SnapTier, Vec } from '@weasel-js/geom/nd';
