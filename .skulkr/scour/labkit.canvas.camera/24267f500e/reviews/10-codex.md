## A touch outside the camera can turn its single touch into a claimed pinch
- where: packages/labkit/src/canvas/cameraTouchClaims.ts:29 (useTouchClaims)
- scenario: Hold one finger on surrounding page content and touch a scroll-enabled camera with the other. The camera receives only its own pointer, but TouchEvent.touches includes both fingers across the document, so it prevents the browser's default handling even though its dispatcher cannot pinch.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraTouchClaims.ts
- size: function
- cause: document-wide touch count
- confidence: sure

## Nested cameras inherit gestures they explicitly disable
- where: packages/labkit/src/canvas/cameraScope.tsx:70 (CameraScope)
- scenario: Put a Stage with drag and touch pinch disabled inside a default Stage. The inner input scope still has the outer registry as a parent. Its dispatcher uses scope-wide action lookup, which falls back to the outer drag and touch zoom descriptors when the inner camera omits them. The inner dispatcher can therefore handle gestures its props say to leave alone.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraScope.tsx, packages/labkit/src/canvas/CameraInput.tsx, packages/labkit/src/canvas/cameraPointerDemand.ts
- size: design
- cause: inherited defaults survive local opt-outs
- confidence: sure

## Modifier-wheel zoom still consumes trackpad pinches when pinch is disabled
- where: packages/labkit/src/canvas/cameraActions.ts:77 (useCameraActions)
- scenario: Set wheel to 'mod' and pinch to false in a Stage on Windows. A trackpad pinch delivered as ctrl+wheel matches the remaining modifier-wheel binding and zooms the Stage although trackpad pinch was disabled. The API needs to express the overlap where the browser delivers the same event for both inputs.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraActions.ts, packages/labkit/src/canvas/cameraGestures.ts
- size: design
- cause: wheel and trackpad bindings accept identical input
- confidence: sure

## Canvas width and height swap after observation in vertical writing mode
- where: packages/labkit/src/canvas/measuredBox.ts:53 (useMeasuredBox)
- scenario: Give a 400 by 200 CanvasStack a class with writing-mode: vertical-rl in a vertical-text layout. Initial measurement uses physical dimensions; the observer then reads inlineSize 200 as width and blockSize 400 as height. Drawing size, frame origin and resize reports switch to the wrong axes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/measuredBox.ts
- size: function
- cause: logical observer axes treated as physical axes
- confidence: sure

## A throwing layer can leave a clip active for later frames
- where: packages/labkit/src/canvas/useLayerScheduler.ts:52 (paintLayer)
- scenario: A layer calls save(), clips to a region, and throws while drawing before it restores. The scheduler's one restore pops the layer's save, leaving the scheduler's save on the stack. With two nested saves and a clip between them, the clip remains active and the next frame's clearRect cannot clear the full canvas. Repeated failed paints grow the save stack.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/useLayerScheduler.ts
- size: design
- cause: unbalanced renderer saves defeat single-restore cleanup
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

<!-- done: 5 findings, files read: 22 -->
