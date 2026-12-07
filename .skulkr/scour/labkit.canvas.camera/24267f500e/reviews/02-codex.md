## A nested Stage can pan the inner camera when the drag starts on the outer Stage
- where: packages/labkit/src/canvas/cameraScope.tsx:41 (CameraScope)
- scenario: Put a small Stage inside a larger Stage, then drag an exposed part of the outer Stage. Both CameraInputs register their `view` dependency in the same scope. The outer dispatcher still receives its own drag but the shared dependency resolves to the latest registered camera, so the inner Stage moves instead of the outer one.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx, packages/labkit/src/canvas/Stage.tsx
- size: design
- cause: camera dispatchers share camera-specific dependencies
- confidence: sure

## Touch-only pinch mode lets the browser cancel a two-finger pan-and-pinch
- where: packages/labkit/src/canvas/cameraTouch.less:9 (scroll touch-action rule)
- scenario: Embed a Stage in a scrolling page with `drag: false, pinch: 'touch'`. Put down two fingers and move their midpoint vertically as you spread them. The browser is allowed to start a vertical pan and cancel the pointer stream, cutting off the camera pinch even though the two-finger gesture was assigned to the camera.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraGestures.ts
- size: design
- cause: native panning permission also applies during a pinch
- confidence: likely

## Duplicate camera contribution IDs leave the earlier contribution partially installed
- where: packages/labkit/src/canvas/cameraContributions.ts:69 (useCameraContributions)
- scenario: A reusable Stage supplies a contribution with the same ID as one supplied by its host. The map retains only the host's binding entry, but the earlier entry's actions, dependencies and hit tests are still installed. Its hit test can claim a point even though its corresponding binding entry has disappeared. Core's contribution merger rejects duplicate IDs before installation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: binding entries and other roles use different duplicate handling
- confidence: sure

## Mounting an unused camera displaces the camera the user last activated
- where: packages/labkit/src/canvas/cameraRegistry.ts:58 (usePublishCamera)
- scenario: Use camera A in a trial, then open an optional second camera B without interacting with it. B pushes on top of A even though A's input scope remains active. Lab zoom controls now address B. Continuing to use A does not republish it because A was already active and its subscription only reacts to an inactive-to-active transition.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional mount publication overrides an active camera
- confidence: sure

## Reading a registered camera throws during server rendering
- where: packages/labkit/src/canvas/cameraRegistry.ts:40 (useRegisteredCamera)
- scenario: Server-render a Lab trial that calls `useTrialCamera` or `useTrialChromeContext`. React throws because this external-store hook has no server snapshot callback. Camera publication runs in an effect, so the server can safely return the empty snapshot.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing server snapshot
- confidence: sure

## The camera transform and the coordinate helpers disagree on an invalid zoom
- where: packages/labkit/src/canvas/worldSpec.ts:49 (applyCamera)
- scenario: A custom canvas renderer receives a view with zoom 0 from a saved setting and uses `applyCamera` to draw and `labScreenToWorld` to pick. The drawing transform collapses both axes, while the picking helper normalizes zoom to a positive floor and returns distinct world points. Both paths are documented to share a transform.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drawing bypasses view normalization
- confidence: sure

## Focusing clipped Stage content offsets the DOM without moving the camera
- where: packages/labkit/src/canvas/Stage.less:5 (.lk-stage)
- scenario: Put a keyboard-focusable button beyond the right edge of a Stage. Tab to it or call focus on it. The overflow-hidden viewport is a scroll container, so the browser can change its scroll offset to reveal the button. The Stage transform and its camera coordinate mapping remain unchanged, leaving pointer coordinates and overlays out of sync with the content.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: clipping also enables browser scrolling
- confidence: sure

## One paint failure skips later layers and leaves a saved canvas state behind
- where: packages/labkit/src/canvas/useLayerScheduler.ts:80 (useLayerScheduler)
- scenario: A layer throws while drawing a frame, for example after an image source becomes invalid. The scheduler skips its restore and every later layer in that frame. A timed layer that keeps throwing also keeps adding saved canvas states on later ticks without releasing them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layer callback runs without cleanup or isolation
- confidence: sure

## Removing a theme color from the spec leaves it in the returned record
- where: packages/labkit/src/canvas/useThemeColors.ts:30 (useThemeColors)
- scenario: Switch between two memoized specs from `{ fill, stroke }` to `{ fill }` while the fill resolves to the same color. The hook reuses the old record because it only compares keys in the new spec. A consumer that enumerates the record still sees the removed stroke.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equality check ignores removed keys
- confidence: sure

## Vertically stretched frames leave the canvas backing store undersampled
- where: packages/labkit/src/canvas/hostBox.ts:52 (embedScale)
- scenario: Embed a canvas stack in a same-origin iframe scaled by `scaleY(2)`. The frame contributes a scale of 1 because the measurement only reads width. CanvasStack keeps the unscaled backing density, and the compositor stretches each vertical pixel over twice the screen height.
- evidence: read
- severity: low
- fix:
- size: function
- cause: frame magnification only measures the horizontal axis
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

<!-- done: 10 findings, files read: 17 -->
