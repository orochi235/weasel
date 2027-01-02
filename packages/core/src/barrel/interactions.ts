/**
 * Part of the `@weasel-js/core` barrel. Origin projections, transform options and pose geometry, drag gesture
 * hooks, pointer sessions, animation, and the `drawnBoxes` dep.
 *
 * @packageDocumentation
 */

// ─── Origin projections say how a pose is read and moved; gesture readers
// convert screen pixels through the camera a drag landed in.
export {
  AUTO_ORIGIN_PROJECTION,
  RECT_ORIGIN_PROJECTION,
  screenTolerance,
  gestureViewReader,
  gesturePlaneReader,
} from '../interactions/gestures/shared';
export type { OriginProjection } from '../interactions/gestures/shared';

// ─── Transform options and geometry: the actions are in @weasel-js/editing ───
export type { MoveOptions } from '../interactions/actions/params/moveOptions';
export type { ResizeOptions } from '../interactions/actions/params/resizeOptions';
export type { RotateOptions } from '../interactions/actions/params/rotateOptions';
export { AUTO_POSE_DESCRIPTOR, isPathLike, isRectPose } from '../core/geometry/autoPoseDescriptor';
export { RECT_POSE_DESCRIPTOR, poseDescriptorForGesture, poseDescriptorForNode } from '../core/geometry/poseDescriptor';
export type { PoseDescriptor, TranslateLead } from '../core/geometry/poseDescriptor';
export { cornerResizeHandles, fixedCornerOf, hitCornerHandle } from '../interactions/gestures/resizeHandles';
export type { CornerHandle } from '../interactions/gestures/resizeHandles';
export { rotatedRectContainsPoint, rotatedRectCorners, rectCorners, rotatePoint, aabbCenter } from '../core/geometry/rotatedRect';
export type { DragHookArgs, DragScratchInit } from '../interactions/gestures/shared/dragScratch';
export { useDragRect } from '../interactions/gestures/dragRect';
export type {
  DragRectController,
  DragRectCtx,
  DragRectEndCtx,
  UseDragRectOptions,
  DragRectPoint,
  DragRectBounds,
} from '../interactions/gestures/dragRect';
export { useDragGesture, dragPointOf } from '../interactions/gestures/dragGesture';
export type {
  UseDragGestureOptions,
  DragGestureController,
  DragGestureCtx,
  DragGestureEndCtx,
  DragGesturePoint,
  DragGesturePhase,
} from '../interactions/gestures/dragGesture';
export { useDragRadial } from '../interactions/gestures/dragRadial';
export type {
  DragRadialPoint,
  DragRadialState,
  DragRadialCtx,
  DragRadialEndCtx,
  UseDragRadialOptions,
  DragRadialController,
} from '../interactions/gestures/dragRadial';
export {
  openPointerSession, DRAG_THRESHOLD_PX, pastDragThreshold, CONTROL_SELECTOR, isInControlWithin, isPrimaryPress,
  pressedElementOf,
} from '@weasel-js/routing';
export type { PointerSession, PointerSessionCallbacks, PointerSessionCancelReason, PointerSessionOptions } from '@weasel-js/routing';
export { startCarry } from '@weasel-js/routing';
export type { Carry, CarryCallbacks, CarryOptions, CarryPayload, CarryPointer, CarryStage } from '@weasel-js/routing';
export { createSweepAction, SWEEP_SPEC } from '@weasel-js/routing';
export { BETWEEN_GESTURES } from '@weasel-js/routing';
export type { SweepBinding, SweepItem, SweepOptions, SweepPress, SweepRun, SweepSpec } from '@weasel-js/routing';
export { enumerateAnchors, withCoord, type PathAnchor } from '../interactions/actions/edit-anchors/geometry';
export {
  locksOf, type EditAnchorsParams, type HandleLock, type HandleLocks,
} from '../interactions/actions/edit-anchors/params';

export { translatePoseViaDescriptor, visualBoundsViaDescriptor } from '../core/geometry/poseDescriptor';
export { resolveSpatialReference } from '../interactions/actions/targets/spatialReference';
export { sceneBoxFrames, scenePoseFrame, sceneWorldUnder, worldPoseOf, worldPoses } from '../interactions/actions/transforms/poseFrame';
export { undeclaredMagnifications, createUnitFrameLookup, type UndeclaredMagnification } from '../interactions/actions/transforms/magnification';
export { moveNodes, moveNodesOps, MOVE_NODES_REQUIRES } from '../interactions/actions/transforms/moveNodes';
export type { PoseFrame, PoseReading } from '../interactions/actions/transforms/poseFrame';
export type { SpatialReference, SpatialReferenceSources } from '../interactions/actions/targets/spatialReference';
export {
  lastTransform, captureTransformStart, recordTransform, forgetTransform, readTransformMemory, writeTransformMemory,
} from '../interactions/actions/transform-again/memory';
export type { RepeatableTransform, TransformMemory } from '../interactions/actions/transform-again/memory';
export { requiresOperands } from '../interactions/actions/defaults/requiresOperands';
export type { CloneBehavior, CloneBehaviorResult, CloneEnd } from '../interactions/gestures/types';

// ─── Animation primitives (tween, spring, easings) ──────────────────────────
export * from '../animation';

// ─── The `drawnBoxes` dep: the box move, resize, rotate, flip, align and distribute measure ─
export { drawnBoxes, drawnBoxesIn, poseBoxes } from '../interactions/actions/targets/drawnBoxes';
export type { DrawnBoxes, DrawnBoxesDeps, DrawnBoxesSource } from '../interactions/actions/targets/drawnBoxes';

// Types the signatures above name from sibling packages, so a consumer names them from core too.
export type {
  AnimationHandle, BlitsEasing, ClipBinder, ClipValue, EventBookingHandle, Interpolate, Joint, JointTransform,
  KeyEasing, Skeleton, SkeletonPose, Skin, StaggerDelay, StaggerOptions, TimelineEvent,
} from '@weasel-js/animator';
export type { LengthRun, LengthTable } from '@weasel-js/geom';

export type {
  CompositorMode, HoldHandle, HoldOptions, HoldRowsOptions, Interrupt, OnTarget, RowsHoldHandle, ShownArray, TargetDecayOptions,
  TargetPhysicsOptions, TargetSpringOptions, TargetTable, TargetTweenOptions,
} from '@weasel-js/animator';
export type { ActiveMode } from '@weasel-js/modes';
