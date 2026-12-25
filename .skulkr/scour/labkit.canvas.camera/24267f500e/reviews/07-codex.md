## Touches outside the camera count toward its pinch
- where: packages/labkit/src/canvas/cameraTouchClaims.ts:29 (useTouchClaims)
- scenario: With drag disabled and touch pinch enabled, hold one finger on the page outside the stage and put another on the stage. The stage sees two document touches and cancels native handling even though its dispatcher received only one press. Only touches belonging to the same camera pinch should suppress native handling.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx
- size: function
- cause: document-wide touch count used for camera ownership
- confidence: sure

## The stage's touch listener can cancel native gestures on its overlay
- where: packages/labkit/src/canvas/cameraTouchClaims.ts:35 (useTouchClaims)
- scenario: Put a scrollable control in a Stage overlay and enable touch pinch with drag disabled. Two touches starting on the control bubble to the host and are canceled even though the overlay is outside both touch-policy elements and should keep its native gestures.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx, packages/labkit/src/canvas/Stage.tsx, packages/labkit/src/canvas/CanvasStack.tsx
- size: design
- cause: host listener ignores the target's input region
- confidence: sure

## Control-wheel trackpad pinches still zoom with trackpad pinch disabled on Windows and Linux
- where: packages/labkit/src/canvas/cameraActions.ts:77 (useCameraActions)
- scenario: Configure a 2D camera with wheel 'mod' and pinch 'touch'. A trackpad pinch delivered as Ctrl+wheel still zooms the camera on platforms where Ctrl is Mod, because removing the dedicated trackpad binding leaves an equivalent wheel binding live. The published options promise that this pinch is left to the page.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraGestures.ts
- size: design
- cause: indistinguishable wheel inputs exposed as independent settings
- confidence: sure

## A context-menu-only camera skips the recognizer that opens menus on long press
- where: packages/labkit/src/canvas/cameraPointerDemand.ts:21 (needsPress)
- scenario: Mount a camera in a Lab with a context menu and turn off drag and touch pinch, with no tap or home callback. The camera registers the contextMenu binding but leaves the pointer channel off. Holding a pen or finger cannot arm the core recognizer's long-press timer or reach its synthetic contextMenu fallback, even though a right click can still open the menu.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: contextMenu omitted from press demand despite its recognizer fallback
- confidence: sure

## A vertical-writing canvas swaps its width and height after measurement
- where: packages/labkit/src/canvas/measuredBox.ts:53 (useMeasuredBox)
- scenario: Give a CanvasStack a 400×240 CSS-pixel viewport under writing-mode vertical-rl. The initial offset measurement is 400×240, but ResizeObserver reports inlineSize 240 and blockSize 400. The hook assigns them as width and height, treats the disagreement as a scale, and resizes the canvases and world origin to the wrong box. Canvas and pointer geometry should both use physical width and height.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: logical observer axes treated as physical axes
- confidence: sure

## Changing the stage content size can leave positioned tiles at stale surface coordinates
- where: packages/labkit/src/canvas/Stage.tsx:127 (Stage)
- scenario: Render a fixed-size surface tile positioned against the right edge of Stage content, then change size.width with the viewport and camera fixed. The tile moves without resizing and the viewport observer sees no change. The surface keeps its cached position until another invalidation, while the DOM position updates immediately.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: content dimensions omitted from surface invalidation dependencies
- confidence: sure

## Fractional borders shift the camera's pointer origin away from the canvas origin
- where: packages/labkit/src/canvas/hostBox.ts:20 (bordersOf)
- scenario: Style a CanvasStack or Stage with a 1.5 CSS-pixel left border on a 2× display. The child starts at the fractional inner edge, but hostBox adds integer clientLeft to the client origin and the measured canvas size subtracts integer border totals. The resulting input origin and pixel extent can disagree with the actual inner box and the error grows on screen inside a magnified Stage.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: integer CSSOM geometry used for fractional border edges
- confidence: sure

## A renderer that throws after saving context state leaves the scheduler's save on the stack
- where: packages/labkit/src/canvas/useLayerScheduler.ts:42 (paintLayer)
- scenario: A timed layer saves the canvas context, applies a clip, and calls a drawing helper that throws before the layer's restore. The scheduler catches the error, but its restore only pops the layer's save. Its own save survives each failed frame and the promised cleanup does not hold.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: one restore cannot unwind an arbitrary renderer's save stack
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

<!-- done: 8 findings, files read: 22 -->
