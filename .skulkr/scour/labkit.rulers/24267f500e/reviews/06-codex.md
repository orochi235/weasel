## The overview lets a throwing layer abort drawing the other layers
- where: packages/labkit/src/overview/overviewCanvases.tsx:67 (LayersCanvas)
- scenario: A visible layer throws while rendering, as exercised by the main stack scheduler's throwing-layer test → the overview skips context restoration and never paints the remaining layers in that pass. The main stack restores the context and continues painting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unguarded layer render callback
- confidence: sure

## Overview navigation keys intercept input editing inside the overview
- where: packages/labkit/src/overview/overviewKeys.ts:64 (useOverviewKeys)
- scenario: A stage supplies an overview render callback containing a text input. Focus the input and press Home or an arrow → its bubbling key event moves the camera and cancels native caret movement. The navigation shortcuts should apply to the focused overview box.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bubbling key handler ignores event target
- confidence: sure

## Overview repaints can stroke paths left over from previous frames
- where: packages/labkit/src/overview/overviewCanvases.tsx:67 (LayersCanvas)
- scenario: A timed layer appends a segment at its current position and strokes it each frame, relying on the empty current path supplied by the stack's paintLayer → on the overview's second frame both segments are stroked. Clearing pixels and restoring canvas state leave the current path intact. The overview should give the layer the same empty path as the stack.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted current path reset
- confidence: sure

## The schema fixture can generate groups deeper than its documented limit
- where: packages/labkit/src/pbt.fixture.ts:204 (shapeSpec)
- scenario: The schema property tests sample a recursive group branch four times in succession → the fixture emits four nested groups despite documenting a maximum of three. The small depth bias lowers the chance of choosing another group but imposes no three-level cutoff.
- evidence: read
- severity: low
- fix:
- size: line
- cause: depth bias used without a depth cap
- confidence: sure

## Files read

packages/labkit/src/overview/TrialOverview.tsx
packages/labkit/src/overview/index.ts
packages/labkit/src/overview/overviewCanvases.tsx
packages/labkit/src/overview/overviewKeys.ts
packages/labkit/src/passthrough/weasel-canvas.ts
packages/labkit/src/pbt.fixture.ts
packages/labkit/src/rulers/CameraRulers.less
packages/labkit/src/rulers/CameraRulers.tsx
packages/labkit/src/rulers/guideSnap.ts
packages/labkit/src/rulers/rulersEntry.ts
packages/labkit/src/rulers/rulersPart.tsx

<!-- done: 4 findings, files read: 11 -->
