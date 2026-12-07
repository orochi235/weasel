## A nested Stage can pan the wrong camera
- where: packages/labkit/src/canvas/cameraScope.tsx:41 (CameraScope)
- scenario: Mount a pannable Stage inside another Stage, then drag on the outer Stage outside the inner one. The two dispatchers share their action and dep registries because the inner scope returns its children directly. Both inputs install an unqualified view dep, so the outer dispatcher's pan can resolve the inner camera instead of moving its own content. Sharing the input scope should let overlay actions reach the outer dispatcher while keeping each dispatcher's camera-specific deps local.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx
- size: design
- cause: dispatcher-local camera deps registered on a shared scope
- confidence: likely

## Replacing a contribution's id leaves hit tests from the replaced entry active
- where: packages/labkit/src/canvas/cameraContributions.ts:69 (useCameraContributions)
- scenario: Give a camera a contribution with a layer hit test and give the host a contribution of the same id with different bindings and no hit test. The host entry wins in the dispatcher map, but the replaced entry still claims points. A binding targeting an empty point can lose to the obsolete affordance even though the effective contribution supplies no layer there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dispatch entries deduplicate by id while role installation uses the original list
- confidence: sure

## Touch-only camera pinch can lose its pointers to page scrolling
- where: packages/labkit/src/canvas/cameraTouch.less:8 (scroll touch-action rule)
- scenario: On a touch screen, configure a camera with drag disabled and pinch set to touch inside a scrollable page. Put down two fingers and start moving them vertically together before spreading them. The browser is permitted to start native panning and cancel the pointer streams, so the camera's two-finger gesture ends and the page scrolls. The advertised mode reserves two-finger input for the camera and allows page scrolling with one finger.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraGestures.ts, packages/labkit/src/canvas/CameraInput.tsx, packages/labkit/src/canvas/Orbit.tsx
- size: design
- cause: touch-action permits native panning without distinguishing pointer count
- confidence: likely

## Stage focus can move the content independently of its camera
- where: packages/labkit/src/canvas/Stage.less:5 (.lk-stage)
- scenario: Zoom into a Stage containing focusable DOM controls, then tab to a control outside the visible Stage. The browser can scroll the overflow-hidden Stage to expose the focused control. Its content moves without any corresponding change to the view, so hit tests and world-to-client projections are off by the Stage's scroll offset.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the camera viewport is also a programmatically scrollable container
- confidence: sure

## Server rendering a trial throws while reading its camera
- where: packages/labkit/src/canvas/cameraRegistry.ts:40 (useRegisteredCamera)
- scenario: Server-render a trial, including one with no mounted camera. Its useTrialCamera hook reads the registry through useSyncExternalStore without a server snapshot, which causes React's server renderer to throw. Camera publication happens in effects, so the server can render with a null camera.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing getServerSnapshot
- confidence: sure

## Orbit magnification stays at 100% whenever no home camera is supplied
- where: packages/labkit/src/canvas/orbitZoom.ts:33 (orbitZoomView)
- scenario: Mount an Orbit without its optional home callback, start at distance 10 and set zoom to 2. The adapter sets distance 5, then get divides 5 by 5 and still reports zoom 1. Setting zoom to 2 a second time takes the distance to 2.5. A camera at an absolute zoom of 2 should report that zoom and repeat the same distance for the same request.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the zoom reference falls back to the changing current distance
- confidence: sure

## A collapsed transform produces unusable host dimensions and coordinates
- where: packages/labkit/src/canvas/hostBox.ts:27 (hostBox)
- scenario: Measure a laid-out camera under a scale(0) animation at its starting frame. Its positive offset width and zero client width produce a scale of zero. hostBox then returns NaN dimensions, and clientToHost divides by zero for forwarded input or other client points. The measurement should represent an unavailable host mapping instead of supplying non-finite camera inputs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero client scale used as a divisor
- confidence: sure

## A throwing layer renderer leaves canvas state on the save stack
- where: packages/labkit/src/canvas/useLayerScheduler.ts:80 (useLayerScheduler)
- scenario: A timed custom layer calls clip or changes its drawing state and then throws while rendering a frame. The scheduler skips restore, and the next tick starts from the leaked state. The lingering clip can prevent a full clear even after the renderer recovers. Repeated failures also leave a saved state per attempt.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canvas restore is only on the successful render path
- confidence: sure

## Removing a requested theme color can leave the previous color record in place
- where: packages/labkit/src/canvas/useThemeColors.ts:30 (useThemeColors)
- scenario: Switch between two stable specs, one requesting accent and background and the other only accent, while the accent value stays the same. The hook keeps the previous record and still returns background. A caller enumerating the record gets a key its current spec never requested.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equality checks only the new keys
- confidence: sure

## Canvas painting and coordinate conversion disagree for an unnormalized view
- where: packages/labkit/src/canvas/worldSpec.ts:48 (applyCamera)
- scenario: Pass the same view with zoom 0 and finite pan to applyCamera and labScreenToWorld. The canvas transform collapses both axes while the coordinate helper maps through a positive zoom floor. These helpers promise inverse mappings and should use the same effective camera.
- evidence: read
- severity: low
- fix:
- size: function
- cause: projection normalizes the input view while painting uses its raw values
- confidence: sure

## Using an already-active camera can leave zoom controls pointed at a newly mounted sibling
- where: packages/labkit/src/canvas/cameraRegistry.ts:63 (usePublishCamera)
- scenario: With two cameras publishing to one key under a shared actions root, interact with camera A, then mount camera B. B's initial publication wins the registry key even though A remains the active input scope. Press or scroll on A again. Its scope was already active, so A is never republished and zoom controls still drive B despite A being the last camera used.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: publication tracks active-state transitions instead of activation events
- confidence: sure

## Clamping a zoom can flip the Y axis of a y-up view
- where: packages/labkit/src/canvas/cameraView.ts:45 (clampZoomAbout)
- scenario: Pass a previous view at scale {x:1,y:-1} and its next anchored zoom at {x:4,y:-4}, with max 2. The returned scale is {x:2,y:2}. A y-up view should stay y-up at the bound, and the world point at the zoom anchor should stay under that screen point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the X scale and inverse-scale delta are reused for both axes
- confidence: sure

## A NaN zoom request bypasses the advertised camera range
- where: packages/labkit/src/canvas/cameraZoom.ts:19 (zoomCameraTo)
- scenario: Call the trial's setZoom with NaN, for example from parsing an empty custom zoom field. With a registered camera whose range is 0.1 to 32, both bounds passed to zoomAt become NaN. zoomAt normalizes the result to 1e-9 and hands that out-of-range step to the camera setter. The fallback path without a registered camera also normalizes NaN to the floor, but only the registered path promises bounds and can abruptly send a scene camera to its minimum instead of ignoring the invalid entry.
- evidence: read
- severity: low
- fix:
- size: line
- cause: non-finite requested zoom reaches the clamp bounds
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

<!-- done: 13 findings, files read: 17 -->
