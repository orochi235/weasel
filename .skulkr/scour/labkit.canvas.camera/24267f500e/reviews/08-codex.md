## A camera can suppress native touch behavior in an independent nested camera
- where: packages/labkit/src/canvas/cameraTouchClaims.ts:29 (useTouchClaims)
- scenario: Put a stage that leaves touch to the browser in the overlay of a stage with drag disabled and touch pinch enabled. A two-finger touch in the inner stage bubbles to the outer stage's listeners, which cancel the native gesture even though the inner camera leaves it to the page.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/Stage.tsx, packages/labkit/src/canvas/CameraInput.tsx
- size: design
- cause: touch cancellation ignores camera ownership
- confidence: likely

## Unused contribution views and markers can prevent a camera from mounting
- where: packages/labkit/src/canvas/cameraContributions.ts:61 (useCameraContributions)
- scenario: Pass two contributions with distinct entry IDs and input roles, each with a marker of the same ID for use on its original surface. The camera ignores both markers, but the full surface merge throws on their IDs before either contribution can install its input roles. Duplicate IDs on unused views cause the same failure.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: full surface validation on input-only contributions
- confidence: sure

## Camera host measurements round away fractional borders
- where: packages/labkit/src/canvas/hostBox.ts:22 (bordersOf)
- scenario: In a browser at device pixel ratio 2, give a stage a 0.5 CSS px border. The client and offset metrics used for the border are integers, so the padding-box origin and extent cannot both match the actual fractional edges. The camera then maps pointer positions and computes its center from a different box than the one its content occupies. A scaled ancestor magnifies the error in client space.
- evidence: read
- severity: low
- fix:
- size: function
- cause: integer DOM metrics used for fractional borders
- confidence: sure

## Vertical writing mode swaps a canvas stack's measured dimensions
- where: packages/labkit/src/canvas/measuredBox.ts:53 (useMeasuredBox)
- scenario: Mount a canvas stack in a vertical-writing container with a physical box 300 px wide and 200 px tall. The initial measurement uses physical axes, but the first ResizeObserver report treats inline size as width and block size as height. It detects a nonexistent transform and reports a 200-by-300 viewport with inflated backing density.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: logical observer axes treated as physical axes
- confidence: sure

## The resize fallback mistakes a content box for a border box
- where: packages/labkit/src/canvas/measuredBox.ts:54 (useMeasuredBox)
- scenario: On a host 300 by 200 px with 2 px borders and 8 px padding on each edge, an observer report without borderBoxSize provides a 280-by-180 content rect. The code treats the difference from the client rect as magnification and then subtracts the border again, reporting 276 by 176 instead of the 296-by-196 padding box the canvases fill.
- evidence: read
- severity: low
- fix:
- size: function
- cause: contentRect stored without accounting for padding and borders
- confidence: sure

## A throwing layer can leave a clip active on its next paint
- where: packages/labkit/src/canvas/useLayerScheduler.ts:48 (paintLayer)
- scenario: A render callback saves the context, clips to render a subsection, and throws before its restore. The scheduler catches the exception and pops the callback's save, leaving its own frame on the stack. If the callback changes the transform or clip before its save, that state also survives into later frames, where it can restrict even the clear operation. Repeated failures leave a saved frame per paint.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one restore assumes the callback balanced its context stack
- confidence: sure

## Fractional backing dimensions can retain pixels at the canvas edge
- where: packages/labkit/src/canvas/useLayerScheduler.ts:45 (paintLayer)
- scenario: A 101 CSS px canvas at density 1.5 gets a 152-pixel backing width from CanvasStack. A layer that draws past the viewport can fill the final column, but the next paint clears only 151.5 pixels on that axis. The backing edge can retain old color while the layer stops drawing there.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clear bounds use unrounded layout dimensions
- confidence: likely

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

<!-- done: 7 findings, files read: 22 -->
