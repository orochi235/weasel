## Nested stages overwrite the outer camera's input dependencies
- where: packages/labkit/src/canvas/cameraScope.tsx:41 (CameraScope)
- scenario: Render a separately pannable Stage inside an outer Stage. Both mount CameraInput against the same action and dep registries because the inner scope returns its children directly. Both CameraInputs register view, rootView and worldToClient there. Whichever provider is on top supplies its camera even during a drag on the other stage's exposed area, so the drag can move the wrong stage. The dispatchers need their own camera-local dependencies even when sharing tools.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/Stage.tsx, packages/labkit/src/canvas/CameraInput.tsx
- size: design
- cause: shared registry for camera-local dependencies
- confidence: sure

## Reading a registered camera throws during server rendering
- where: packages/labkit/src/canvas/cameraRegistry.ts:40 (useRegisteredCamera)
- scenario: Server-render a component that calls useRegisteredCamera before any camera effects have run, including a component outside the provider. React's useSyncExternalStore throws because the hook omits getServerSnapshot. The server can render the unregistered state as null.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing server snapshot
- confidence: sure

## Page scrolling can cancel a pinch that begins with one moving finger
- where: packages/labkit/src/canvas/cameraTouch.less:8 (scroll touch mode)
- scenario: On a touch screen, set drag false and pinch to touch. Begin moving the first finger vertically before the second lands. The browser can start native panning and send pointercancel for that finger because pan-y is allowed. The camera can no longer form a two-pointer pinch from that sequence, despite this mode promising both page scrolling and a camera pinch.
- evidence: read
- severity: low
- fix: packages/labkit/src/canvas/cameraGestures.ts
- size: design
- cause: native scroll owns and cancels first pointer
- confidence: sure

## Inherited contributions can leave a hidden entry's hit layer active
- where: packages/labkit/src/canvas/cameraContributions.ts:69 (useCameraContributions)
- scenario: A Stage passes its own contribution with id "handles" and a Lab supplies a different inherited contribution with that id. The map retains only the inherited entry, while the local entry's actions, deps and hit layers still install. On an area claimed only by the local layer, the dispatcher gets a hit from an entry whose bindings were overwritten. Duplicate ids should be rejected or resolved consistently across all input roles.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only bindings are deduplicated by entry id
- confidence: sure

## An invalid contribution action leaks registrations made before it
- where: packages/labkit/src/canvas/cameraContributions.ts:51 (useCameraContributions)
- scenario: On a mounted parent camera scope, mount a nested camera with contributions containing a valid action followed by an action with an invalid id or default binding. ActionsRegistry.register throws during validation of the second action. The effect never returns its cleanup, so the first action remains in the shared scope after React's error boundary removes the failed camera.
- evidence: read
- severity: low
- fix:
- size: function
- cause: registration has no rollback on partial failure
- confidence: sure

## A throwing layer skips later layers and leaves its canvas state saved
- where: packages/labkit/src/canvas/useLayerScheduler.ts:80 (useLayerScheduler)
- scenario: A timed layer clips its context and then throws because an image is temporarily unavailable. The frame exits before restore and skips the valid layers after it. On retry the failing layer's clip still constrains clearRect and subsequent painting. If it keeps throwing on ticks, each tick adds another saved state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unguarded layer callback between save and restore
- confidence: sure

## Removed layers accumulate in the dirty set while the stack stays hidden
- where: packages/labkit/src/canvas/useLayerScheduler.ts:50 (useLayerScheduler)
- scenario: An offscreen but mounted stack keeps changing layers with new document or item ids. Each commit marks the new ids dirty, the visibility gate prevents the frame from clearing the set, and removing a layer prunes only lastRenderRef. The dirty set grows with every past id for as long as the stack remains hidden.
- evidence: read
- severity: low
- fix:
- size: line
- cause: removed dirty ids are retained until paint
- confidence: sure

## A smaller theme color spec retains removed keys
- where: packages/labkit/src/canvas/useThemeColors.ts:30 (useThemeColors)
- scenario: Switch from one memoized spec with foreground and background to another with only foreground. If foreground still resolves to the same value, the hook returns the previous record, leaving background present indefinitely. The result should reflect the current spec even when all surviving colors are equal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equality compares only surviving keys
- confidence: sure

## Drawing and unprojecting disagree for a zero zoom
- where: packages/labkit/src/canvas/worldSpec.ts:48 (applyCamera)
- scenario: Pass a view read from storage with zoom 0 to applyCamera and labScreenToWorld. The canvas transform collapses all drawing to one point, while unprojection normalizes the same zoom to the positive floor and returns a world point. applyCamera promises to be the inverse and needs the same view normalization.
- evidence: read
- severity: low
- fix:
- size: line
- cause: raw transform bypasses shared normalization
- confidence: sure

## Focusing clipped stage content scrolls it independently of the camera
- where: packages/labkit/src/canvas/Stage.less:5 (stage viewport)
- scenario: Put a focusable control in a part of the stage content outside the viewport and tab to it. Overflow hidden makes the viewport a scroll container, so focusing the control can scroll it into view without an onViewChange. Overlays and input conversion still use the original camera pan and viewport origin, so they no longer align with the displayed content.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: overflow clipping creates a native scroll container
- confidence: sure

## Disabling camera drag also lets native scrolling cancel contributed drags
- where: packages/labkit/src/canvas/Stage.tsx:153 (Stage)
- scenario: Embed a Stage on a scrolling page with gestures.drag false and a contribution binding a touch drag on an affordance, such as pulling a guide down from a ruler. The dispatcher can claim the drag, but data-lk-touch still allows native vertical panning because it depends only on camera gestures. The browser can cancel the pointer before the guide drag completes. Disabling background pan should still allow the contributed handle to own its touch drag.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraGestures.ts, packages/labkit/src/canvas/cameraTouch.less, packages/labkit/src/canvas/CanvasStack.tsx
- size: design
- cause: touch policy omits contributed drag targets
- confidence: sure

## A collapsed host axis produces NaN dimensions and invalid input coordinates
- where: packages/labkit/src/canvas/hostBox.ts:27 (hostBox)
- scenario: Animate an ancestor from scale(1) to scale(0) while a drag is captured. At scale zero the element has positive offsetWidth and a zero client rect width, so clientScaleOf returns zero. hostBox computes 0/0 and clientToHost divides by zero on subsequent captured moves. A collapsed host should report no usable measurement or conversion.
- evidence: read
- severity: low
- fix: packages/labkit/src/canvas/CameraInput.tsx
- size: function
- cause: zero client scale accepted as invertible
- confidence: sure

## Orbit zoom reads the same externally supplied camera at two magnifications
- where: packages/labkit/src/canvas/orbitZoom.ts:47 (orbitZoomView)
- scenario: With home at distance 10 and the live camera at distance 5, change maxDistance to 4 while retaining the controlled view. The orbit still reads and renders distance 5. The adapter's get reports 200%, but zoomOf on the very same view clamps distance to 4 and reports 250% to the chrome. The display and zoom commands should read the same effective distance.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/Orbit.tsx
- size: function
- cause: only the stored-view reader clamps distance
- confidence: sure

## A newly mounted camera can mask the camera the user is still using
- where: packages/labkit/src/canvas/cameraRegistry.ts:59 (usePublishCamera)
- scenario: Activate camera A in a trial, then mount B in a separate sibling input scope under the same trial publication key. B publishes immediately and tops the stack even though A remains the active scope. Further presses and wheels on A leave isActive true, so A never republishes on those interactions and the trial zoom chrome keeps driving B.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: every mount wins publication but only activation edges restore it
- confidence: sure

## Files read

packages/labkit/src/canvas/Stage.less
packages/labkit/src/canvas/Stage.tsx
packages/labkit/src/canvas/camera.ts
packages/labkit/src/canvas/cameraContributions.ts
packages/labkit/src/canvas/cameraGestures.ts
packages/labkit/src/canvas/cameraRegistry.ts
packages/labkit/src/canvas/cameraScope.tsx
packages/labkit/src/canvas/cameraTouch.less
packages/labkit/src/canvas/cameraView.ts
packages/labkit/src/canvas/cameraZoom.ts
packages/labkit/src/canvas/canvasCoords.ts
packages/labkit/src/canvas/hostBox.ts
packages/labkit/src/canvas/index.ts
packages/labkit/src/canvas/orbitZoom.ts
packages/labkit/src/canvas/useLayerScheduler.ts
packages/labkit/src/canvas/useThemeColors.ts
packages/labkit/src/canvas/worldSpec.ts

<!-- done: 14 findings, files read: 17 -->
