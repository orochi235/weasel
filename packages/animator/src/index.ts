export * from './types';
export { createHostedAnimator, type AnimatorHost, type HostedAnimator } from './createHostedAnimator';
export { createTarget, type AxisBuffer, type Target, type TargetAxes, type TargetOptions } from './target';
export type { AxisName, AxisPaths, ExplicitAxisPaths, AxisRef, StepPrefixes } from './axisNames';
export {
  COMPOSITOR_PROPERTIES, createElementTarget, type ElementAnimation, type ElementStyle, type ElementTargetBase, type ElementTargetHeld, type ElementTargetKept, type ElementTargetOptions, type StyledElement,
} from './elementTarget';
export type { CompositorMode, HoldComposite, Interrupt } from './targetTypes';
export { createTargetTable, type ShownArray, type TargetTable, type TargetTableBase, type TargetTableOptions } from './targetTable';
export { axesOf, type Axes } from './engine/axes';
export { lineBetween, offsetValue } from './engine/axesMath';
export { checkTargetSpring, checkTargetTween } from './engine/checks';
export { createSlew, slewToward, type Slew, type SlewRates } from './slew';
export {
  createColorOverrideRegistry, type ColorOverrideRegistry,
  type ColorOverride, type ColorOverrideFn, type VertexColorChannel,
} from './colorRegistry';
export { createTrimOverrideRegistry, type TrimOverrideRegistry, type TrimEdge, type TrimOverride } from './trimRegistry';
export {
  tweenVertexColors, springVertexColors, staggerVertexColors,
  type TweenVertexColorsOptions, type SpringVertexColorsOptions, type StaggerVertexColorsOptions,
} from './colorHelpers';
export { cycleVertexColors, type CycleVertexColorsOptions, type CycleHandle } from './colorCycle';
export { rainbowVertexColors, solidVertexColors } from './colorArrays';
export type { ColorInterpolate } from './colorInterpolate';
export { bindClip, checkClip, isBlitsEasing, nestedRun, rangeTimeline, resolveKeyEasing, sampleTrack, timelineEnd, toClip, type LengthReader, type NestedRun } from './timeline';
export type {
  BlitsEasing, BoundClip, Clip, ClipBinder, ClipEventTrack, ClipKey, ClipRemap, ClipSampledTrack, ClipTimeline, ClipTimelineTrack, ClipTrack,
  ClipValue,
} from './timeline';
export type {
  EventBooking,
  EventBookingHandle,
  EventTrack,
  KeyEasing,
  Keyframe,
  NestedTimeline,
  SampledTrack,
  TimelineClock,
  TimelineEvent,
  TimelineHandle,
  TimelineOptions,
  TimelineTrack,
  Track,
  TrackFace,
} from './timeline';
export { mirrorPose } from './rig/mirrorPose';
export { resolveSkeleton } from './rig/resolveSkeleton';
export { jointAxes, skeletonAxes } from './rig/skeletonAxes';
export { solveIk, type IkLimit, type IkPoint, type IkResult, type SolveIkOptions } from './rig/solveIk';
export { IDENTITY_JOINT, type Joint, type JointTransform, type SkeletonPose, type Skeleton } from './rig/types';
export { motionsFromRest, toSkinPolygon, skinPath, type Skin } from './rig/skin';
export { autoSkin, type AutoSkinOptions } from './rig/autoSkin';
export { addJoint, dropSkinJoints, jointAt, jointPositions, moveJoint, removeJoint } from './rig/skeletonEdits';
export { brushWeights, jointShares, setJointWeights } from './rig/weightEdits';

// `createLoop` / `createTweenLoop` / `createStagger` / `createTimeline` are
// intentionally NOT re-exported. They take internal seams (supervisor factory,
// completion watcher, register) that only `useAnimator` can supply.
// Consumers access these primitives via `animator.loop` / `animator.tweenLoop` /
// `animator.stagger` / `animator.timeline`.
