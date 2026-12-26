/**
 * `@weasel-js/kernel3d` — poses, an orbit camera, ray picking, and
 * screen-projected chrome over core's scene graph and dispatcher.
 *
 * It hosts a renderer rather than owning one: a consumer brings its own and
 * the kernel hands it poses. The one thing that touches WebGL is the line
 * pass, which draws into the consumer's own context when it is called.
 *
 * @packageDocumentation
 */

export {
  MAX_PITCH, DEFAULT_ORBIT_LIMITS, createCamera, cameraBasis, cameraEye, cameraFrame, cameraLogDepth, cameraView,
  cameraViewProjection, clampCamera, orbitBy, dollyBy, dollyToward, panBy,
  type Camera3d, type CameraBasis, type CameraDepth, type CameraFrame, type OrbitLimits,
} from './camera';
export { LOG_DEPTH_GLSL, logDepthAt, logDepthUniform, type LogDepth } from './logDepth';
export { UNIT_CUBE, pose3, poseMatrix, aabbOfPose, withAabb, type Pose3 } from './pose3';
export { POSE3_COMPOSITION } from './composePose3';
export { pathMotion3, type PathMotion3, type PathMotion3Options } from './pathMotion3';
export {
  screenToNdc, ndcToScreen, rayThroughScreenPoint, projectAabbToScreen,
  type ChromeBox, type ScreenRect,
} from './screen';
export {
  screenBoxOf, createNodeAtPoint3dDep, createPickNearest, createAreaSelect3dDep, createSnap3dDep,
  createPoseDescriptor, worldPoseOf,
  type AreaSelect3dOptions, type NodeBounds, type Node3d, type Pick3dOptions, type Scene3d, type Snap3dOptions,
  type Viewport3d, type ViewportSource, type World3d,
} from './deps';
export { createInsert3dDep, type Footprint, type InsertNode3d, type InsertOptions, type InsertSelection } from './insert';
export { projectPoint } from './project';
export { drawnNodes3d, pixelsPerUnitAt, pixelsPerUnitThrough, type Drawn3d, type DrawnNodes3dOptions } from './lod';
export {
  aimOf3d, aimSpace3d, cameraOfAim3d, type Aim3d, type Aim3dOptions, type Frustum3d,
} from './aim';
export {
  alignPlaneSource, boxSnapSource, groundGridSource, type GroundGridSourceOptions,
} from './snap/sources';
export { projectSnapMarks, type ScreenLine, type ScreenPoint } from './snap/marks';
export type { Landing3d } from './snap/landing';
export {
  AXIS_COLORS, AXIS_DIRECTIONS, WORLD_AXES, axisHandleAt, axisHandles,
  type AxisHandle, type AxisHandleOptions, type WorldAxis,
} from './axisMove/handles';
export {
  AXIS_HANDLE_KIND, MOVE_AXIS_ACTION_ID, AXIS_MOVE_CONTRIBUTION_ID, axisOfHit, createAxisMove,
  type AxisMove, type AxisMoveOptions,
} from './axisMove/action';
export { collectOverlayBoxes } from './overlays';
export {
  HEAD, HEAD_OVERDRAW, headFor, layoutLine, type HeadShape, type HeadSize, type LineLayout,
} from './lines/head';
export {
  LINE_FLOATS, packLines, visibleRuns, type Line3, type LineRun3, type VisibleRun3,
} from './lines/pack';
export { createLinePass, type LineDrawOptions, type LinePass } from './lines/pass';
export {
  cameraOrbitAction, cameraPanAction, cameraDollyAction, cameraPinchDollyAction, cameraHomeAction, useOrbitTool,
} from './tools';
export { KERNEL3D_TOOLS, useKernel3dTools, type Kernel3dToolId } from './toolSets';
export type { Camera3dDep } from './cameraDep';
export { createCameraDep, type CameraDepOptions } from './createCameraDep';
export { createCameraRigContribution, createCameraRigActions, type CameraRigGestures, type CameraRigOptions } from './cameraRig';
export { kernel3dKitSettingsSchema, type Orbit3dKitSettings } from './kitSettings';
// Reaches the `declare module '@weasel-js/routing'` block that adds `camera3d` to
// `DepSchema`. Type-only: the module has no runtime side effect, and a bare
// import would be emitted and then dropped under `sideEffects: false`.
import type {} from './cameraDep';
export type { DollyParams } from './actionParamSchema';

// Carries kernel3d's IconName augmentation into the published declarations.
export type { Kernel3dIconName } from './icons.gen';
