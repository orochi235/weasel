## Fractional borders shift the camera's pointer origin
- where: packages/labkit/src/canvas/hostBox.ts:22 (bordersOf)
- scenario: A camera host with a 1.5px border on a DPR 2 display has a fractional padding-box origin, but clientLeft and clientTop are integers. hostBox shifts input by the integer border while the absolutely positioned content starts at the fractional border. The same rounding feeds the backing dimensions.
- evidence: read
- severity: low
- fix: packages/labkit/src/canvas/measuredBox.ts
- size: function
- cause: integer DOM metrics used for fractional border geometry
- confidence: sure

## Vertical writing mode swaps canvas dimensions after measurement
- where: packages/labkit/src/canvas/measuredBox.ts:53 (useMeasuredBox)
- scenario: A 300 by 150 canvas stack in a vertical-rl layout initially reads physical offset dimensions. The resize observer then supplies inlineSize 150 and blockSize 300. The hook reports 150 by 300 and also treats the matching physical client rect as a transform, so backing density and viewport geometry change after the first observer delivery.
- evidence: read
- severity: low
- size: function
- cause: logical observer dimensions treated as physical axes
- confidence: sure

## A context-menu-only camera loses the dispatcher’s touch long press
- where: packages/labkit/src/canvas/cameraPointerDemand.ts:21 (needsPress)
- scenario: Mount a Stage in the lab with drag and pinch disabled, no home callback, and the lab context menu enabled. Its contextMenu binding leaves pointer demand false. Mouse contextmenu still has its own channel, but the pointer recognizer cannot synthesize the long-press fallback to contextMenu on touch devices that do not supply the native event.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx
- size: function
- cause: context-menu synthesis omitted from pointer demand
- confidence: sure

## Touch claims cancel browser gestures over overlay controls
- where: packages/labkit/src/canvas/cameraTouchClaims.ts:27 (useTouchClaims)
- scenario: Add a scrollable overlay to Stage and use drag:false with the default touch pinch enabled. A two-finger touch inside the overlay bubbles to the host and is canceled unconditionally, even though Stage intentionally puts its touch policy on the content and underlay to leave the overlay's controls alone. A single touch on an overlay control can also be canceled if a contribution hit lies at the same client coordinates underneath.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx, packages/labkit/src/canvas/Stage.tsx
- size: function
- cause: host-wide touch cancellation ignores event target
- confidence: sure

## Stage misses padding-only viewport resizes
- where: packages/labkit/src/canvas/Stage.tsx:119 (Stage)
- scenario: A consumer styles a Stage with a fixed 400px content-box width and toggles 20px of padding on either side. The padding-box viewport draws 40px wider, but watchResize observes only the content box, so onResize and surface rect invalidation do not run.
- evidence: read
- severity: low
- size: function
- cause: observed box differs from measured viewport
- confidence: sure

## Orbit zoom can also change the viewing angle
- where: packages/labkit/src/canvas/orbitZoom.ts:46 (orbitZoomView)
- scenario: A controlled standalone Orbit keeps its current pitch at 0.6 radians while its maxPitch prop is lowered to 0.4. Orbit reads the supplied view directly. The next Lab zoom step goes through orbitZoomView.set and clamps pitch as well as distance, so the image tilts even though the zoom adapter promises to move only distance.
- evidence: read
- severity: low
- fix: packages/labkit/src/canvas/Orbit.tsx
- size: function
- cause: distance-only update applies whole-camera clamp
- confidence: sure

## Files read

packages/labkit/src/canvas/Stage.less
packages/labkit/src/canvas/Stage.tsx
packages/labkit/src/canvas/camera.ts
packages/labkit/src/canvas/cameraActions.ts
packages/labkit/src/canvas/cameraContributions.ts
packages/labkit/src/canvas/cameraGestures.ts
packages/labkit/src/canvas/cameraPointerDemand.ts
packages/labkit/src/canvas/cameraRegistry.ts
packages/labkit/src/canvas/cameraScope.tsx
packages/labkit/src/canvas/cameraTouch.less
packages/labkit/src/canvas/cameraTouchClaims.ts
packages/labkit/src/canvas/cameraView.ts
packages/labkit/src/canvas/cameraZoom.ts
packages/labkit/src/canvas/canvasCoords.ts
packages/labkit/src/canvas/hostBox.ts
packages/labkit/src/canvas/index.ts
packages/labkit/src/canvas/measuredBox.ts
packages/labkit/src/canvas/orbitZoom.ts
packages/labkit/src/canvas/transformChanges.ts
packages/labkit/src/canvas/useLayerScheduler.ts
packages/labkit/src/canvas/useThemeColors.ts
packages/labkit/src/canvas/worldSpec.ts

<!-- done: 6 findings, files read: 22 -->
