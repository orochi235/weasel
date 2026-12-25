## Overview keyboard shortcuts intercept keys from nested controls
- where: packages/labkit/src/overview/overviewKeys.ts:65 (useOverviewKeys)
- scenario: Render a text input in the overview's DOM picture and tab into it. Left Arrow or Home bubbles to the overview box, which cancels the input's caret movement and moves the camera. The camera shortcuts should act when the box itself has focus.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: missing event target check
- confidence: sure

## Overview redraws reuse the previous frame's canvas paths
- where: packages/labkit/src/overview/overviewCanvases.tsx:65 (LayersCanvas)
- scenario: A timed layer appends its current marker with ctx.rect() and calls ctx.fill(), relying on the stage's per-paint path reset. As the marker moves, the overview fills all previous marker positions too. Clearing pixels and restoring context state leaves the current path intact. Each overview repaint should start with a fresh path as the stage does.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: missing beginPath before layer render
- confidence: sure

## A throwing layer aborts the overview's entire paint
- where: packages/labkit/src/overview/overviewCanvases.tsx:67 (LayersCanvas)
- scenario: A canvas layer throws while its data is loading. The stage logs the failure and paints subsequent layers. The overview's layout effect throws into React, and a timed repaint aborts before restoring the context or painting subsequent layers. The overview should apply the same per-layer failure isolation as the stage.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: overview bypasses the stack's guarded paintLayer helper
- confidence: sure

## Schema fixture generates groups deeper than its declared limit
- where: packages/labkit/src/pbt.fixture.ts:204 (shapeSpec)
- scenario: The schema and section-tree property tests can draw four successive group branches followed by a leaf, despite the fixture declaring groups nest up to three deep. depthSize biases the branch selection and leaves maxDepth infinite, so the generator can produce progressively larger trees outside its stated test domain.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: depth bias used as a depth bound
- confidence: sure

## An unframed canvas overview advertises a Home shortcut that does nothing
- where: packages/labkit/src/overview/TrialOverview.tsx:133 (Overview)
- scenario: Mount a canvas overview with width and height alone, as TrialOverview.timed.test.tsx does. The box advertises Home in its label and aria-keyshortcuts, but without bounds or stage content viewForKey returns null and Home does not center the camera. The accessibility text should reflect which keys the box can handle.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: static shortcut metadata for an optional frame
- confidence: sure

## Turning rulers off leaves an active guide preview visible
- where: packages/labkit/src/rulers/CameraRulers.tsx:87 (CameraRulers)
- scenario: Start a guide drag, keep that pointer down, and switch off the rulers through the trial's Guides control with another input. The strips disappear, but the draft line stays visible and can keep moving because the contribution gate checks only new hit tests. Turning off the ruler affordance should also end its in-progress edit.
- evidence: read
- severity: low
- fix: packages/labkit/src/rulers/rulersEntry.ts, packages/guides/src/rulers/actions.ts
- size: design
- cause: visibility changes gate new presses without cancelling the active drag
- confidence: likely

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

<!-- done: 6 findings, files read: 11 -->
