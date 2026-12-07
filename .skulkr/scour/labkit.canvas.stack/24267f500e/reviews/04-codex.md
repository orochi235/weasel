## A vertical-only CSS transform changes the stack's reported layout height
- where: packages/labkit/src/canvas/CanvasStack.tsx:99 (useMeasuredBox)
- scenario: Put a 200 × 100 stack inside an ancestor with `transform: scaleY(2)`. Width still matches, so the stack reports and draws at 200 × 200 CSS px. Its canvas is then scaled again by the ancestor and clipped. A centered world origin and linked cursor are displaced relative to the actual stack.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transform detection only examines width
- confidence: sure

## A stack watches device density on the wrong window
- where: packages/labkit/src/canvas/CanvasStack.tsx:111 (useMeasuredBox)
- scenario: Render the stack through a portal into a second window, then move that window to a display with a different DPR while its CSS dimensions stay the same. The density watcher is armed on the opener, so a density-only change in the portal window leaves its backing buffers stale.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted owner-window argument
- confidence: sure

## Orbit claims double clicks even without a home view
- where: packages/labkit/src/canvas/Orbit.tsx:219 (OrbitDispatch)
- scenario: Supply no `home` callback, or one that returns null, and double-click the viewport. The registered home action receives the current view as a valid destination, consumes the gesture and calls `onViewChange` even though no reset is available.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing home is replaced with current view
- confidence: sure

## A wheel-only 2D camera still captures primary presses
- where: packages/labkit/src/canvas/CameraInput.tsx:302 (CameraDispatch)
- scenario: Use a stack with `gestures={{ drag: false, tap: false, pinch: 'trackpad' }}` and an overlay with a plain div that handles clicks. Even with no pointer gesture bound, the dispatcher starts a pointer session and captures on the host for presses on the div. The resulting click can be retargeted to the host instead of reaching the overlay.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer channel stays enabled independently of its bindings
- confidence: sure

## Linked cursors render against the previous externally supplied view
- where: packages/labkit/src/canvas/LinkedCursor.tsx:21 (LinkedCursor)
- scenario: Leave the shared pointer over an overview and change the stack's pan through its controlled `view` prop, for example from a keyboard reset or a linked view update. The crosshair reads the previous camera during render, while the canvas draws the new view. Updating the camera ref in the insertion effect does not schedule a new crosshair render, so the offset can persist until the next pointer event.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CanvasStack.tsx, packages/labkit/src/canvas/Stage.tsx, packages/labkit/src/canvas/cameraScope.tsx
- size: function
- cause: render-time projection reads a camera ref updated after render
- confidence: sure

## HostActions keeps dispatching on a replaced host element
- where: packages/labkit/src/canvas/HostActions.tsx:47 (HostDispatch)
- scenario: Keep `HostActions` mounted with a stable `hostRef` while conditionally replacing the element assigned to that ref, such as switching between two keyed preview panes. The dispatcher attachment depends on the ref object, so wheel and hover actions stay on the detached pane and do not run over the replacement. The same identity check also leaves the camera-versus-own-dispatcher choice stale if the ref switches to the camera element.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: host identity tracked as a ref object rather than as a DOM element
- confidence: sure

## HostActions announces the registry before its actions are installed
- where: packages/labkit/src/canvas/HostActions.tsx:40 (HostDispatch)
- scenario: In `onRegistry`, look up a supplied action to initialize a control or trigger it once for initialization. The notification runs before the registration effect, so the lookup misses or finds an inherited action with the same ID. Replacing the actions while keeping the same callback also gives it no notification after registration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: notification effect runs independently of registration
- confidence: sure

## Orbit wheel dolly drifts under a scaled ancestor
- where: packages/labkit/src/canvas/Orbit.tsx:261 (OrbitDispatch)
- scenario: Display a 200 × 100 orbit viewport at twice its layout size and wheel at its visible center. The dispatcher's default wheel mapping divides out the transform and sends (100, 50), while `camera3d.size()` reports (400, 200) in client pixels. Kernel3d interprets the sample as off-center and slides the target when dollying.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wheel anchor uses layout pixels while viewport uses client pixels
- confidence: sure

## Orbit removes an external viewport's preexisting touch policy
- where: packages/labkit/src/canvas/Orbit.tsx:112 (Orbit)
- scenario: Point an orbit at an existing viewport marked `data-lk-touch="scroll"`, then unmount the orbit or switch its viewport. The previous viewport stays mounted, but cleanup removes its original attribute and changes its touch behavior.
- evidence: read
- severity: low
- fix:
- size: line
- cause: attribute teardown does not preserve its prior value
- confidence: sure

## Sibling canvas cameras sharing a pointer store publish the same source ID
- where: packages/labkit/src/canvas/CameraInput.tsx:305 (CameraDispatch)
- scenario: Put two stacks under one pointer provider, as can happen in a trial with more than one camera. A pointer over the first is published as `stage`, so the second stack's linked cursor mistakes it for its own pointer and hides. When a stack that last published unmounts, its cleanup can also clear the other stack's newer pointer because both use the same ID.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/LinkedCursor.tsx, packages/labkit/src/canvas/CanvasStack.tsx, packages/labkit/src/canvas/Stage.tsx
- size: design
- cause: constant source ID shared by all 2D cameras
- confidence: sure

## A trial can lose annotation wheel forwarding while a camera remains mounted
- where: packages/labkit/src/canvas/CameraWheelContext.ts:36 (useCameraWheelSlot)
- scenario: Mount two cameras and a separate input scope inside one trial. Use camera A, then activate the separate scope and remove camera A while camera B stays mounted. Camera A clears the slot on cleanup, and camera B cannot claim it while the non-camera scope remains active. Wheeling a portalled annotation no longer reaches the remaining camera until it is activated directly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: single mutable owner with no fallback to a mounted camera
- confidence: sure

## Orbit misses viewport size changes caused by CSS transforms
- where: packages/labkit/src/canvas/Orbit.tsx:127 (Orbit)
- scenario: Change the scale of an ancestor of a mounted orbit viewport from 1 to 2 while its layout box stays constant. The actions read the new client dimensions on demand, but `onResize` and surface rect invalidation are only driven by the layout ResizeObserver. A renderer sized from the callback can retain the old viewport while input uses the new one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: client-rect measurement depends only on layout resize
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

<!-- done: 12 findings, files read: 11 -->
