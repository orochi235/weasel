## A 2D camera still captures presses with all pointer gestures disabled
- where: packages/labkit/src/canvas/CameraInput.tsx:302 (CameraDispatch)
- scenario: Configure drag, tap, pinch and home as false on a Stage with clickable content and no contributions. The dispatcher still opens a captured pointer session for primary presses on ordinary descendants, such as an SVG shape with a click handler. The capture can retarget the click to the host even though the camera has no binding for the press. With its pointer gestures disabled, the camera should leave those presses to the content.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer channel always enabled
- confidence: sure

## An Orbit without a home still handles double-click by writing its current view
- where: packages/labkit/src/canvas/Orbit.tsx:219 (OrbitDispatch)
- scenario: Omit home or return null from it, then double-click the orbit. Its camera dep supplies the current view as a home, so kernel3d's home action clamps and calls onViewChange, treating the gesture as handled. With no destination, the action should pass without writing. An externally supplied view outside the current limits can even move on this supposedly inert double-click.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: current-view fallback hides absent home
- confidence: sure

## An inactive camera can keep receiving forwarded annotation wheels
- where: packages/labkit/src/canvas/CameraWheelContext.ts:29 (useCameraWheelSlot)
- scenario: Activate a trial's camera and then activate a sibling trial's scope. The first camera's registry becomes inactive, but its wheel slot still forwards events because the subscription only writes on activation. Scrolling that inactive trial's portalled annotation still dispatches into the old camera instead of releasing the slot while inactive.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: slot retained on scope deactivation
- confidence: sure

## HostActions stays attached to an old element when a stable ref is retargeted
- where: packages/labkit/src/canvas/HostActions.tsx:72 (useOnCameraElement)
- scenario: Keep HostActions mounted with the same ref object and replace the referenced host with another element, for example by switching between keyed panes. The camera-element check does not rerun for the new ref value, and a standalone dispatcher also keeps the ref identity its listener effect used on the old node. Actions should follow the attached element and join the camera registry only when it is that camera's host.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: effects track ref object identity
- confidence: sure

## The linked cursor stays at the previous projection after a controlled view change
- where: packages/labkit/src/canvas/LinkedCursor.tsx:21 (LinkedCursor)
- scenario: Keep the pointer stationary over the overview and change the stack's controlled view from its parent, such as via a reset or an overview recenter. LinkedCursor renders using camera.view.get() before useCameraView publishes the new props in its insertion effect. The commit updates the drawing but never notifies the cursor, so the crosshair can stay at the old location until the pointer moves or another render occurs.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CanvasStack.tsx, packages/labkit/src/canvas/Stage.tsx
- size: function
- cause: render reads a commit-updated imperative view
- confidence: sure

## A mounted stack does not update its backing density when its ancestor's transform changes
- where: packages/labkit/src/canvas/CanvasStack.tsx:114 (useMeasuredBox)
- scenario: Put a CanvasStack inside a Stage, then zoom the Stage from 1× to 3×. The stack's layout size and its window's size and DPR are unchanged, so none of the installed watchers remeasure it. Its 1× backing store is enlarged by the browser and goes blurry, although mounting at 3× gives a sharper backing store for the same displayed size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transform scale measured only on layout and window changes
- confidence: sure

## Orbit dollies around the wrong point inside a scaled viewport
- where: packages/labkit/src/canvas/Orbit.tsx:259 (OrbitDispatch)
- scenario: Display a 400 × 300 orbit viewport at 2× using an ancestor transform, and wheel at its visible center. The dispatcher's default local conversion divides out the transform, so kernel3d gets (200, 150) against the camera dep's 800 × 600 client size. It slides the target toward an off-center point instead of keeping the target centered. Touch pinch uses the same mismatched conversion for its centroid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout-space anchors mixed with client-space sizes
- confidence: sure

## Orbit removes touch configuration that was already on a supplied viewport
- where: packages/labkit/src/canvas/Orbit.tsx:112 (Orbit)
- scenario: Pass an independently mounted viewport with data-lk-touch="scroll" to Orbit, then switch Orbit to another viewport. The old viewport remains mounted, but Orbit deletes its original attribute, so its CSS touch behavior changes after Orbit leaves. The viewport should recover its previous configuration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional attribute removal on teardown
- confidence: sure

## A standalone HostActions can run its parent camera's wheel action
- where: packages/labkit/src/canvas/HostActions.tsx:47 (HostDispatch)
- scenario: Mount HostActions on a pane inside a Stage with a wheel binding for a different modifier. Scroll plainly over the pane while the Stage has plain-wheel zoom. The pane's dispatcher searches ancestor actions and deps, finds the Stage's zoom and runs it with coordinates local to the pane. It consumes the event before the Stage receives it and zooms around the wrong point. The pane's dispatcher should leave a wheel it has no binding for to the Stage.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: separate dispatcher hears the parent action scope
- confidence: sure

## Joining a camera with HostActions can hide the live dispatcher's diagnostics
- where: packages/labkit/src/canvas/HostActions.tsx:47 (HostDispatch)
- scenario: After the camera dispatcher is mounted, mount HostActions on its element. Although it calls useGestureDispatcher with enabled false, that hook still registers its own dispatchTrace and keymaps in the shared dep registry. The newest trace shadows the camera's live trace, so a diagnostic that resolves dispatchTrace sees the inactive dispatcher's trace while the camera handles input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disabled dispatcher still publishes its deps
- confidence: sure

## Unmounting a 2D camera can clear another camera's pointer
- where: packages/labkit/src/canvas/CameraInput.tsx:305 (CameraDispatch)
- scenario: Share a pointer store between two mounted 2D cameras. Move over the first, then the second, and remove the first while the pointer is still over the second. The first publisher remembers its last view id, and teardown clears the current pointer if the ids match. Both publishers use "stage", so the second camera loses its current pointer until another move.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/LinkedCursor.tsx, packages/labkit/src/overview/TrialOverview.tsx
- size: design
- cause: constant view id used as publisher identity
- confidence: sure

## CanvasStack treats a CSS border as extra backing density
- where: packages/labkit/src/canvas/CanvasStack.tsx:99 (useMeasuredBox)
- scenario: Give a stack an ordinary 2 px border through className. Its ResizeObserver reports the content box and getBoundingClientRect reports the larger border box, so useMeasuredBox reads a scale above 1 even with no transform. The camera also maps from the outer border edge while an absolutely positioned canvas starts inside the border, so a wheel anchor or tap is offset from the drawing.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx, packages/labkit/src/canvas/hostBox.ts
- size: function
- cause: inconsistent boxes for measurement and input
- confidence: sure

## CanvasStack story layers ignore the world frame passed through their args
- where: packages/labkit/src/canvas/CanvasStack.stories.tsx:24 (makeColoredLayer)
- scenario: Supply a centered or y-up worldSpec in a CanvasStack story's args. Harness forwards it to CanvasStack, so the dispatcher pans and anchors zoom in that frame, but the rectangles still draw using only zoom and pan. The displayed world origin disagrees with the camera, and zoom can slide the rectangles away from the pointer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: render callback omits the provided frame
- confidence: sure

## Nesting a CanvasStack in a Stage makes the outer camera use the inner camera's view
- where: packages/labkit/src/canvas/CanvasStack.tsx:254 (CanvasStack)
- scenario: Render a CanvasStack in part of a Stage and give each a separate controlled view. CameraScope sees the outer CameraContext and reuses the Stage's input scope, but CanvasStack still mounts its own CameraInput and registers the same view dep and camera action ids. The two dispatchers now resolve one shared set of deps and actions. For example, mount the inner stack after the Stage and wheel over the Stage outside the stack. The outer dispatcher can zoom the inner stack, whose view dep was registered last.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraScope.tsx, packages/labkit/src/canvas/Stage.tsx
- size: design
- cause: distinct camera elements share one input scope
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

<!-- done: 14 findings, files read: 11 -->
