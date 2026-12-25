## Touch pinch suppression crosses overlay and camera boundaries
- where: packages/labkit/src/canvas/cameraTouchClaims.ts:29 (useTouchClaims)
- scenario: Set `drag: false, pinch: 'touch'` on a Stage with an overlay. Keep one finger on the overlay or elsewhere on the page and put a second on the stage. The host cancels the second touch because the document has two contacts, even when the camera cannot form a pinch from them. Two touches on the overlay can also cancel its native handling. Only contacts belonging to the camera's input surface should count.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx, packages/labkit/src/canvas/Orbit.tsx, packages/labkit/src/canvas/Stage.tsx, packages/labkit/src/canvas/CanvasStack.tsx
- size: design
- cause: document-wide touch count on a shared ancestor
- confidence: sure

## Enabling one-finger camera drag disables native pinch even when touch pinch is off
- where: packages/labkit/src/canvas/cameraGestures.ts:66 (touchMode)
- scenario: Set `gestures={{ drag: true, pinch: false }}` on a Stage embedded in a page. Its content receives `touch-action: none`, so the browser cannot pinch-zoom there and the camera has no touch pinch binding. The disabled gesture should reach the page.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraTouch.less
- size: function
- cause: drag policy overrides independent pinch setting
- confidence: sure

## Opposing frame and stage scales overallocate the canvas backing store
- where: packages/labkit/src/canvas/measuredBox.ts:62 (useMeasuredBox)
- scenario: A frame is stretched 2× horizontally and its embedded page stretches a stack 2× vertically. The stack appears 2× larger on both axes. Multiplying the stage's largest axis by the embedding's largest axis asks for 4× density and up to four times the necessary pixels before the cap. Compose each axis through the frame chain before choosing a density.
- evidence: read
- severity: low
- fix: packages/labkit/src/canvas/hostBox.ts
- size: function
- cause: independent axis maxima multiplied
- confidence: sure

## Vertical writing mode swaps the measured canvas dimensions
- where: packages/labkit/src/canvas/measuredBox.ts:53 (useMeasuredBox)
- scenario: Place a 600×400 stack under `writing-mode: vertical-rl`. The initial rect is 600×400, but the observer reports inline 400 and block 600. The hook interprets that as a physical 400×600 box and a transform, giving the renderer, frame origin and resize callback the wrong dimensions. The observer's logical sizes need to be mapped to physical axes.
- evidence: read
- severity: medium
- size: function
- cause: logical sizes treated as physical sizes
- confidence: sure

## Base DPR can exceed the documented backing pixel cap
- where: packages/labkit/src/canvas/measuredBox.ts:19 (backingDensity)
- scenario: A 2560×1800 CSS-pixel stack on a 2× display asks for 18,432,000 pixels per layer at scale 1, exceeding the documented 16,777,216 maximum. The DPR floor wins over the cap. Larger ordinary high-density workspaces amplify the excess across all layers.
- evidence: read
- severity: low
- size: design
- cause: DPR floor overrides absolute pixel budget
- confidence: sure

## A thrown layer render can leave a clip and saved state behind
- where: packages/labkit/src/canvas/useLayerScheduler.ts:52 (paintLayer)
- scenario: A layer clips to a plot area, calls `ctx.save()` inside that clip and then throws while drawing. The scheduler's single restore pops the layer's save and leaves the clip and the scheduler's saved state in place. The next paint's clear is clipped, so stale pixels survive outside it. Repeated failures can also accumulate saved states.
- evidence: read
- severity: medium
- size: function
- cause: single restore assumes balanced renderer saves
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
