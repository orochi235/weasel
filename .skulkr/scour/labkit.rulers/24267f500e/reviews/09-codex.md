## Overview strokes can replay paths from previous paints
- where: packages/labkit/src/overview/overviewCanvases.tsx:67 (LayersCanvas)
- scenario: A timed layer adds a line to the current path and strokes it each tick as a point moves. The main canvas resets the current path via paintLayer. The overview clears pixels but retains the path, so it redraws old lines and accumulates path segments every tick.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: current path survives clearRect and restore
- confidence: sure

## A throwing layer can break the entire overview update
- where: packages/labkit/src/overview/overviewCanvases.tsx:67 (LayersCanvas)
- scenario: A layer throws while painting, followed by a healthy layer. The main stack logs the error, restores the context, and paints the healthy layer. The overview skips its restore and aborts the loop. On a layout-effect paint the exception also escapes the component's commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overview bypasses paintLayer's exception handling
- confidence: sure

## Overview hotkeys intercept keys from its rendered controls
- where: packages/labkit/src/overview/overviewKeys.ts:64 (useOverviewKeys)
- scenario: A stage supplies an overview render callback containing a focusable range input. With focus on that input, Right Arrow bubbles to the overview box. The handler cancels the range adjustment and pans the stage, although the overview box itself does not have focus.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: keyboard handler accepts events from focused descendants
- confidence: sure

## Overview drops caller layers whose IDs share an internal prefix
- where: packages/labkit/src/overview/overviewCanvases.tsx:39 (shownLayers)
- scenario: A canvas instrument supplies a visible layer with the string ID '__lk_grid'. The main stack paints it, but the overview omits it even though it is instrument content. Labkit's internal drag feedback layer already chooses an unused ID when faced with an instrument layer of the same name, so ID spelling alone does not establish layer ownership.
- evidence: read
- severity: low
- fix: packages/labkit/src/canvas/useLayerScheduler.ts, packages/labkit/src/dragdrop/feedbackLayer.ts
- size: design
- cause: layer ownership inferred from an unrestricted caller ID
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
