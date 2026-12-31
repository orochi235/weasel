// `@weasel-js/core/math` — the pose descriptors and pixel sizes, with no
// React anywhere in the import graph.
//
// The barrel reaches the canvas and the hooks, so importing `@weasel-js/core`
// from a Node process pulls React in whether or not a single component is
// used. A server rendering a layout needs this half and must not need the other.
//
// Each name comes from a leaf module rather than from core's own barrels, which
// reach the canvas.
//
// One leaf reaching this package's own barrel is enough to undo all of it.
// `npm run check:react-free` is what notices, and it reads the built closure.

export type { PoseDescriptor } from 'core/geometry/poseDescriptor';
export { translatePoseViaDescriptor } from 'core/geometry/poseDescriptor';
export { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
export { rotatePoint } from 'core/geometry/rotatedRect';
export { CLIP_NOTHING, clipNothing } from 'core/scene/nodeFields/clipNothing';
export { checkPixelRenderRect, pixelRenderSize } from 'canvas/headless/pixelRenderRect';
