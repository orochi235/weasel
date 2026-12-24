## A 2D camera with no tap callback still captures clicks
- where: packages/labkit/src/canvas/CameraInput.tsx:236 (CameraDispatch)
- scenario: An embedded CanvasStack disables drag and touch pinch and supplies no onHitTest, leaving tap at its default. CameraDispatch still enables the pointer channel and registers a click action whose callback does nothing. A press on non-control overlay content can be captured by the host, taking the click from the original target even though the camera has no tap work.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tap routing ignores callback presence
- confidence: sure

## Orbit applies its touch policy to overlay controls
- where: packages/labkit/src/canvas/Orbit.tsx:113 (Orbit)
- scenario: Embed Orbit in a scrolling page with its default gestures, no separate viewport, and an overlay button. A finger starting on the button cannot scroll the page because the orbit wrapper is in its touch-action chain and declares none. The canvas guide requires the policy on the drawing surface and excludes overlays.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/Orbit.less
- size: function
- cause: touch policy attached to scene and overlay wrapper
- confidence: likely

## A mounted camera can leave the trial's wheel slot empty
- where: packages/labkit/src/canvas/CameraWheelContext.ts:64 (useCameraWheelSlot)
- scenario: Mount a camera while an already active sibling input scope holds focus, or replace Orbit's viewport while its scope is inactive and it is the only camera on the slot. Registration adds the forwarder to the array, but claim returns without filling the empty slot. An annotation wheel then goes through the no-camera path until the camera is activated directly, despite a camera being mounted.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback installed only during removal
- confidence: sure

## Replacing the orbit viewport resets its zoom reference
- where: packages/labkit/src/canvas/Orbit.tsx:243 (OrbitDispatch)
- scenario: Use Orbit without home and read its published CameraView at distance 10, then dolly to distance 5. Its zoom reads 200%. Replace the viewport element, for example when switching the layout of a split pane. The new hostRef rebuilds camera3d and zoomView, and orbitZoomView starts its opening-distance cache at 5, so the same camera pose reads 100%.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zoom baseline lifetime tied to input element
- confidence: sure

## HostActions drops pointer opt-in when it joins a camera
- where: packages/labkit/src/canvas/HostActions.tsx:53 (CameraJoin)
- scenario: Mount HostActions with pointer enabled and a drag action on the same element as a CanvasStack configured with drag, touch pinch, tap and home disabled. The action is registered, but CameraJoin ignores pointer and the camera dispatcher leaves its pointer channel off. The same action receives presses on a separate host with pointer enabled.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx
- size: design
- cause: pointer channel demand is lost on registry join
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

<!-- done: 5 findings, files read: 11 -->
