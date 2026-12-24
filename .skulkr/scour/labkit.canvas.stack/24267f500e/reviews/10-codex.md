## Orbit disables native touch handling on its overlay
- where: packages/labkit/src/canvas/Orbit.tsx:113 (Orbit)
- scenario: Mount an Orbit with its default drag gestures and a non-scrollable overlay over a scrollable page, without a separate viewport. Orbit writes the no-touch-action policy on the outer element that contains the overlay, so a finger cannot start a native page scroll there. The canvas guide specifies that the touch policy applies to what the camera draws and leaves overlays alone.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/Orbit.less
- size: function
- cause: shared ancestor receives scene touch policy
- confidence: sure

## Replacing an Orbit viewport resets its zoom reference
- where: packages/labkit/src/canvas/Orbit.tsx:243 (OrbitDispatch)
- scenario: Use an orbit without a home callback, let the zoom chrome read its starting distance, then dolly to 200% and replace the viewport element when switching layouts. The viewport change rebuilds camera3d and the zoom adapter. orbitZoomView captures the current distance again and reads 100% without the camera moving. Reset and subsequent zoom steps now use the new reference.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/orbitZoom.ts
- size: function
- cause: viewport binding owns zoom reference lifetime
- confidence: sure

## Wheel forwarding starts empty when a trial mounts only inactive cameras
- where: packages/labkit/src/canvas/CameraWheelContext.ts:64 (useCameraWheelSlot)
- scenario: Focus or activate an independent input scope in a trial, then mount a camera beside it while that scope remains active. Before the user moves over the camera, wheel over a portalled annotation. The mounted camera is added to the fallback list but the slot stays null because its scope is inactive. The same inactive camera would receive the wheel if a previously active camera had just unmounted.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback assigned only when removing the slot holder
- confidence: sure

## A forwarded wheel can be intercepted before reaching the selected camera
- where: packages/labkit/src/canvas/CameraWheelContext.ts:60 (useCameraWheelSlot)
- scenario: Nest a camera inside a host dispatcher whose wheelFirst returns true and whose wheel action handles the event. With the inner camera selected in the slot, forward a wheel from a portalled annotation. Although the copy does not bubble, it travels through the outer host's capture listener, which handles it and stops propagation. The chosen inner camera never receives the event.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/wheel.ts
- size: design
- cause: synthetic DOM dispatch still runs ancestor capture
- confidence: sure

## Nested 2D cameras publish the pointer as belonging to the outer camera
- where: packages/labkit/src/canvas/CameraInput.tsx:277 (usePublishPointer)
- scenario: Place a CanvasStack in the overlay of another CanvasStack, with a shared pointer store and distinct views. Move the mouse over the inner stack without pressing. The inner listener publishes its world point, then the bubbling pointermove runs the outer listener and overwrites it with the outer point and view ID. LinkedCursor treats the pointer as foreign in the inner stack and local in the outer stack.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts
- size: design
- cause: ancestor publisher handles descendant camera moves
- confidence: sure

## A camera with no tap callback still claims overlay clicks
- where: packages/labkit/src/canvas/CameraInput.tsx:236 (CameraDispatch)
- scenario: Embed a CanvasStack with drag and pinch disabled and no onHitTest, and give it an overlay div with an onClick handler. The implicit tap option still registers a click action with a no-op callback and enables the pointer channel. A mouse press on the plain div is captured by the stack, retargeting the click away from the overlay even though the camera has no press gesture to perform.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tap default ignores missing callback
- confidence: sure

## HostActions can join the wrong registry on a camera element
- where: packages/labkit/src/canvas/HostActions.tsx:113 (HostActions)
- scenario: Mount a HostActions targeting a Stage or CanvasStack's own element under a nested InputScope in its overlay. The inherited CameraContext still identifies the camera's element, so it takes the join path. That path registers on the nested scope's registry and mounts no dispatcher. The camera routes from its own scope and cannot resolve actions registered only in the child scope.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraScope.tsx, packages/labkit/src/canvas/CanvasStack.tsx, packages/labkit/src/canvas/Stage.tsx
- size: design
- cause: join assumes nearest registry owns the camera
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

<!-- done: 7 findings, files read: 11 -->
