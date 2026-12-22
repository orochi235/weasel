## A tap with no callback still captures presses on overlay content
- where: packages/labkit/src/canvas/CameraInput.tsx:236 (CameraDispatch)
- scenario: Mount a CanvasStack with drag and pinch disabled, leave tap at its default, omit onHitTest, and click a non-control overlay div with an onClick handler. The camera still captures the press and registers a click action whose callback does nothing. The capture can retarget the click to the host, so the overlay loses input despite the camera having no press-driven action to perform.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tap enablement ignores callback presence
- confidence: sure

## Wheel forwarding leaves its slot empty when the only camera mounts inactive
- where: packages/labkit/src/canvas/CameraWheelContext.ts:71 (useCameraWheelSlot)
- scenario: Mount a trial's first camera while another input scope is active. The new camera joins the fallback array but claim returns before setting the slot. A wheel over a portalled annotation in that trial has no camera to forward to, despite the documented fallback while any camera is mounted.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: initial registration only assigns an active holder
- confidence: sure

## A nested camera's pointer move is published as an outer camera move
- where: packages/labkit/src/canvas/CameraInput.tsx:277 (usePublishPointer)
- scenario: Put a CanvasStack inside another CanvasStack's overlay and move the pointer across the inner canvas. CameraScope shares the outer pointer store, and core's native pointermove listeners run at both hosts as the event bubbles. The outer listener runs last and replaces the inner view id and world point, so linked cursors use the outer camera's coordinates even though the pointer is over the inner camera.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts
- size: function
- cause: pointer publication does not respect nested camera ownership
- confidence: sure

## CameraInput leaves its touch claims on a replaced host
- where: packages/labkit/src/canvas/CameraInput.tsx:251 (CameraDispatch)
- scenario: Keep CameraInput mounted with drag disabled and touch pinch enabled while swapping the pane held by the same hostRef. The dispatcher and pointer publisher follow the replacement, but useTouchClaims snapshots the element in an effect keyed by the ref object and scroll policy. The new pane loses the touch cancellation that protects a pinch with a moving midpoint from browser scrolling, and the old pane retains its listeners until cleanup.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraTouchClaims.ts
- size: function
- cause: touch claim effect tracks ref identity instead of the element
- confidence: sure

## Changing the orbit viewport resets its zoom percentage
- where: packages/labkit/src/canvas/Orbit.tsx:243 (OrbitDispatch)
- scenario: Mount an orbit without home, let the zoom chrome read it at distance 10, then dolly to distance 5. Replace the viewport element, as when switching panes. The new viewport ref recreates camera3d and zoomView, discarding the lazily captured reference distance. The chrome goes from 200% to 100% without any camera movement, and actual size now targets distance 5 instead of 10.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zoom baseline is tied to the viewport ref identity
- confidence: sure

## HostActions drops a pointer request when joining a camera
- where: packages/labkit/src/canvas/HostActions.tsx:58 (CameraJoin)
- scenario: Register a click or drag action with pointer enabled on the host element of a camera whose drag, tap, touch pinch and home are off and that has no contributions. HostActions joins the camera and registers the action but ignores pointer. CameraDispatch leaves its pointer channel off, so the action never receives a press even though HostActions explicitly requested one.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx
- size: design
- cause: camera join registers actions without requesting their input channel
- confidence: sure

## Files read

packages/labkit/src/canvas/CameraInput.tsx
packages/labkit/src/canvas/CameraWheelContext.ts
packages/labkit/src/canvas/CanvasStack.less
packages/labkit/src/canvas/CanvasStack.stories.tsx
packages/labkit/src/canvas/CanvasStack.tsx
packages/labkit/src/canvas/CanvasStackContext.ts
packages/labkit/src/canvas/HostActions.tsx
packages/labkit/src/canvas/LinkedCursor.less
packages/labkit/src/canvas/LinkedCursor.tsx
packages/labkit/src/canvas/Orbit.less
packages/labkit/src/canvas/Orbit.tsx

<!-- done: 6 findings, files read: 11 -->
