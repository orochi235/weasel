## A wheel-only 2D camera still captures primary presses
- where: packages/labkit/src/canvas/CameraInput.tsx:302 (CameraDispatch)
- scenario: Mount a CanvasStack with drag, tap, home and touch pinch disabled, then press an ordinary non-control overlay child with a click handler. The pointer channel remains enabled and opens a session that captures on the stack. Releasing on the same child can retarget the native click to the stack and skip the child's handler. The wheel-only configuration should leave that press to the child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer channel independent of enabled gestures
- confidence: sure

## CanvasStack measures height in client pixels when only the Y axis is scaled
- where: packages/labkit/src/canvas/CanvasStack.tsx:99 (useMeasuredBox)
- scenario: A 400 × 300 stack under CSS scaleY(2) reports 400 × 600 to onResize and lays out 600px-high canvas layers inside a 300px-high host. With a centered world origin, world zero is placed at layout y=300 instead of y=150. CanvasStack needs the 400 × 300 layout size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transform detection and density use width alone
- confidence: sure

## CanvasStack watches pixel density on the wrong window
- where: packages/labkit/src/canvas/CanvasStack.tsx:111 (useMeasuredBox)
- scenario: Render a stack into a portal in a popout window, then move the popout to a monitor with a different device pixel ratio while the opener and the layout size stay fixed. Measurements read the popout's ratio, but the media query listens on the opener. A ratio-only change can leave the stack drawing at the old backing density.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted owner window argument to watchDevicePixelRatio
- confidence: sure

## CanvasStack keeps its old backing resolution after transform-only magnification
- where: packages/labkit/src/canvas/CanvasStack.tsx:115 (useMeasuredBox)
- scenario: Paint a CanvasStack inside a Stage at zoom 1, then zoom the Stage to 2 through its camera. The stack's layout size, device pixel ratio and window size stay the same. No measurement callback runs, so the Stage enlarges the original backing pixels instead of the stack redrawing at the higher density.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/Stage.tsx
- size: design
- cause: layout and window observers miss ancestor transform changes
- confidence: sure

## A relayed wheel can reach a common ancestor twice
- where: packages/labkit/src/canvas/CameraWheelContext.ts:26 (useCameraWheelSlot)
- scenario: Put a camera with wheel zoom disabled and a portalled annotation box under a common wrapper that listens for wheel. Wheel over the box. The cloned event copies bubbles from the real event, and the camera leaves it unhandled. The wrapper receives the clone from the camera and then the original from the annotation box, so a wrapper wheel handler can perform its action twice for one physical tick.
- evidence: read
- severity: low
- fix:
- size: line
- cause: synthetic handoff copies the original propagation flags
- confidence: sure

## HostActions leaves its dispatcher attached to a replaced host
- where: packages/labkit/src/canvas/HostActions.tsx:48 (HostDispatch)
- scenario: Keep HostActions mounted while replacing a keyed host div with another div using the same useRef object. The dispatcher reads the host only on effect setup, and the ref object's identity and channel settings have not changed. The old detached div retains its listeners and wheel and hover on the new div never reach the registered actions. A host missing on first render can likewise stay unbound when it appears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dispatcher identity follows the ref object instead of its element
- confidence: sure

## HostActions keeps the old camera registry when a stable ref is retargeted
- where: packages/labkit/src/canvas/HostActions.tsx:71 (useOnCameraElement)
- scenario: In a CanvasStack overlay, switch a loupe's stable host ref from the camera element to a separate pane without changing the camera context value. The equality effect does not run again. The loupe's actions remain registered on the camera and no dispatcher is installed on the pane, so input still targets the old surface.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: camera membership memoized by ref identity
- confidence: sure

## A linked cursor lags external view and frame changes until the next render
- where: packages/labkit/src/canvas/LinkedCursor.tsx:21 (LinkedCursor)
- scenario: Keep a shared overview pointer at world (50, 40) and externally set the stack zoom from 1 to 2. The stack's layers use the new prop, but LinkedCursor renders against camera.view.get(), which still holds the preceding commit's view. The insertion effect updates the ref after rendering without invalidating the SVG. The crosshair stays at (50, 40) while the world point moves to (100, 80), until another render.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CanvasStack.tsx, packages/labkit/src/canvas/Stage.tsx, packages/labkit/src/canvas/cameraScope.tsx
- size: design
- cause: rendering from the imperative camera's committed ref
- confidence: sure

## Orbit claims double clicks even when there is no home
- where: packages/labkit/src/canvas/Orbit.tsx:219 (OrbitDispatch)
- scenario: Mount Orbit without a home callback, disable drag and pinch, and double click a non-control display pane. The default home gesture still binds, and camera3d.home returns the current view. The kernel action calls set, invokes onViewChange and claims the double click. The missing home should make the action pass and leave the view and event alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing home replaced with the current camera
- confidence: sure

## Orbit removes an external viewport's preexisting touch policy
- where: packages/labkit/src/canvas/Orbit.tsx:112 (Orbit)
- scenario: Attach Orbit to an existing external pane with data-lk-touch="scroll", then unmount Orbit or move it to a different pane. Cleanup removes the attribute from the original pane, losing its touch policy. The original pane should regain its previous setting when Orbit releases it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: teardown deletes the borrowed attribute instead of restoring it
- confidence: sure

## Two cameras sharing a pointer store publish the same view id
- where: packages/labkit/src/canvas/CameraInput.tsx:305 (CameraDispatch)
- scenario: Mount two CanvasStacks in one trial, move over A and then over B, and unmount A while the pointer is still over B. Both publish as "stage". Core's pointer cleanup compares view ids, so A clears B's current position. The same collision makes either LinkedCursor treat a pointer over its sibling as a pointer over itself and hide the crosshair.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/LinkedCursor.tsx, packages/labkit/src/canvas/cameraScope.tsx
- size: design
- cause: constant view id shared by distinct pointer publishers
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

<!-- done: 11 findings, files read: 11 -->
