## Trial camera lookup throws during server rendering
- where: packages/labkit/src/canvas/cameraRegistry.ts:40 (useRegisteredCamera)
- scenario: Server-render a trial that reads its registered camera through useTrialCamera or useTrialChromeContext → React throws because useSyncExternalStore has no server snapshot. The lookup should return null on the server, where camera registration effects have yet to run.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing server snapshot
- confidence: sure

## Nested stages share camera dependencies and pan the wrong stage
- where: packages/labkit/src/canvas/cameraScope.tsx:41 (CameraScope)
- scenario: Mount a Stage inside another Stage with separate controlled views, then drag in the outer stage outside the inner one → both CameraInputs registered their view and rootView in the same dep registry, so the outer dispatcher can invoke its pan with the inner camera. If the outer registration wins, the inner dispatcher instead pans the outer stage. Each dispatcher should pan the view of its own host.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/Stage.tsx, packages/labkit/src/canvas/CanvasStack.tsx
- size: design
- cause: distinct dispatchers reuse one camera dependency scope
- confidence: sure

## Orbit zoom controls accept distance changes but keep showing 100% without a home
- where: packages/labkit/src/canvas/orbitZoom.ts:33 (orbitZoomView)
- scenario: Mount an Orbit without its optional home at distance 10 and use its registered camera to set 200% → set dollies to distance 5, then get and zoomOf both report 100% again. Asking for 100% now leaves the distance at 5. The controls need a stable reference distance for the magnification they display and apply.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing home falls back to the changing distance on every read
- confidence: sure

## A thrown layer callback leaves saved canvas state on the stack
- where: packages/labkit/src/canvas/useLayerScheduler.ts:80 (useLayerScheduler)
- scenario: A timed layer applies a clip and then throws while its data is temporarily unavailable → the scheduled frame skips restore, so later frames inherit the stale clip and cannot clear or repaint the full layer. Repeated failures also accumulate canvas state. The frame should restore its saved state even when rendering fails.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: restore skipped on callback exception
- confidence: sure

## Canvas redraws retain the previous frame's current path
- where: packages/labkit/src/canvas/useLayerScheduler.ts:79 (useLayerScheduler)
- scenario: A timed descriptor uses rect and stroke to paint a rectangle that moves each tick → clearRect removes the pixels, but the second stroke redraws both the old and new rectangles because save and restore do not save the current path. Each paint should start with an empty path.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: current path survives clearRect and context restore
- confidence: sure

## Theme color records keep keys removed from the specification
- where: packages/labkit/src/canvas/useThemeColors.ts:30 (useThemeColors)
- scenario: Switch between two stable color specs, first containing foreground and accent and then containing only foreground with the same resolved value → the hook returns the old record and still enumerates accent. The record should contain exactly the keys in the active spec.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equality only checks keys in the new record
- confidence: sure

## Painting and picking disagree when the supplied view needs normalization
- where: packages/labkit/src/canvas/worldSpec.ts:48 (applyCamera)
- scenario: Call the exported drawing and coordinate helpers with a view whose zoom is 0, such as a view restored from unvalidated data → applyCamera collapses the drawing to a singular transform while labScreenToWorld and labWorldToScreen use the positive zoom floor. The drawing transform should use the same normalized view as the point conversions.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drawing bypasses shared view normalization
- confidence: sure

## A newly mounted camera can steal zoom controls from the camera the user keeps using
- where: packages/labkit/src/canvas/cameraRegistry.ts:58 (usePublishCamera)
- scenario: A trial has cameras A and B under the same routing root and trial key. Activate A, then mount B → B publishes above A even though A remains the active scope. Drag or wheel on A again → its scope is already active, so the effect never republishes A and the trial's zoom controls still target B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mount order outranks the active camera without a new activation edge
- confidence: sure

## Duplicate contribution IDs split bindings from installed actions and hit layers
- where: packages/labkit/src/canvas/cameraContributions.ts:69 (useCameraContributions)
- scenario: A camera supplies a contribution and a host supplies another with the same ID → the map silently keeps only the host's bindings and eligibility while both contributions' actions, deps and hit layers still install. The camera can claim the first contribution's affordance without its matching binding. The shared contribution merge rejects duplicate IDs before installing either partial interpretation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: entries deduplicate by ID while other roles use the original list
- confidence: sure

## Focusing offscreen stage content moves it outside the camera transform
- where: packages/labkit/src/canvas/Stage.less:5 (stage viewport)
- scenario: Put keyboard-focusable controls across an oversized Stage and tab to a control beyond the visible edge → the browser can scroll the overflow-hidden viewport to reveal it. The content shifts by the resulting scroll offset while CameraInput still computes points using only pan and zoom. Clipping should leave the viewport's position under the camera's control.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: overflow hidden creates a programmatically scrollable viewport
- confidence: sure

## A stage's touch policy disables native scrolling inside its overlay
- where: packages/labkit/src/canvas/Stage.tsx:153 (Stage)
- scenario: Use the viewport overlay for a native touch control such as a range input that relies on browser touch behavior, or put a nested camera with drag and touch pinch disabled over the stage with no intervening scrolling element → the stage still applies touch-action none to the common ancestor. The browser intersects that policy with the descendant's touch-action auto, so the nested camera cannot hand touch scrolling back to the page.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraTouch.less
- size: design
- cause: viewport-wide touch policy also governs overlay descendants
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

<!-- done: 11 findings, files read: 17 -->
