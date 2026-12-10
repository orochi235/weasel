## The overview's viewport outline lags externally controlled camera changes
- where: packages/labkit/src/overview/TrialOverview.tsx:271 (ChromeCanvas)
- scenario: A controlled Stage changes pan through a reset button while the pointer is outside the trial. Stage renders with the new pan, but ChromeCanvas reads camera.view.get() before useCameraView publishes the new view in its insertion effect. The layout effect paints the old rect and it stays there until another render.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: camera snapshot read before commit
- confidence: sure

## Resizing a Stage leaves the overview's viewport outline at its previous size
- where: packages/labkit/src/overview/TrialOverview.tsx:272 (ChromeCanvas)
- scenario: Resize the DOM Stage's container while keeping its view and content size fixed. Stage's resize observer only invokes the optional onResize callback and invalidates tile rects. With no callback driving a render, the overview retains the old outline until another update instead of resizing it with the viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no subscription to camera host size
- confidence: sure

## Redrawing the overview on one canvas changes how independent layers composite
- where: packages/labkit/src/overview/TrialOverview.tsx:240 (LayersCanvas)
- scenario: Draw a background layer and a foreground layer that clears a hole in its own paint. CanvasStack gives each layer its own canvas, so the hole reveals the background. LayersCanvas gives them a shared canvas, so the foreground's clearRect erases the background too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared backing store for independent layers
- confidence: sure

## A bounded guide is drawn where it cannot be grabbed
- where: packages/labkit/src/rulers/CameraRulers.tsx:35 (guideLine)
- scenario: Supply a vertical guide at x=80 with a y span of 50 to 100. The SVG draws it from the top to the bottom of the viewport, but the ruler hit layer only accepts presses near the span. Dragging the visible line at y=150 pans the camera instead of moving the guide.
- evidence: read
- severity: low
- fix:
- size: function
- cause: guide rendering ignores span
- confidence: sure

## The camera snap dep ignores per-gesture source selection
- where: packages/labkit/src/rulers/guideSnap.ts:39 (createPointSnapDep)
- scenario: A camera contribution starts a point session with omit set to ['guides'] to keep the pointer free of ruler guides. A nearby guide still catches the pointer. A contribution that supplies its own source in req.sources also gets no candidates from that source.
- evidence: read
- severity: medium
- fix: packages/core/src/barrel/snap.ts, packages/core/src/import-shims/engine.ts
- size: function
- cause: source filtering bypasses the request
- confidence: sure

## Enabling guide snapping drops point gesture constraints
- where: packages/labkit/src/rulers/guideSnap.ts:67 (createPointSnapDep)
- scenario: A camera action starts a point session at (0,0) with constrain set to 'axis'. With the modifier held, a pointer at (20,3) should stay on the horizontal axis, including when snapping is suspended. The camera point session returns (20,3) on suspension and can snap to an off-axis guide when active because it always resolves over the full plane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hard-coded input plane and unconstrained early return
- confidence: sure

## The property-test run override accepts an infinite count
- where: packages/labkit/src/pbt.fixture.ts:14 (runs)
- scenario: Run a deep property test with WEASEL_PBT_RUNS=1e309. Number converts it to Infinity and runs passes it on, so both the requested number of runs and the timeout from timeoutFor become infinite instead of falling back to finite defaults.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unvalidated numeric run override
- confidence: sure

## Files read

packages/labkit/src/overview/TrialOverview.less
packages/labkit/src/overview/TrialOverview.stories.tsx
packages/labkit/src/overview/TrialOverview.tsx
packages/labkit/src/overview/index.ts
packages/labkit/src/passthrough/weasel-canvas.ts
packages/labkit/src/pbt.fixture.ts
packages/labkit/src/rulers/CameraRulers.less
packages/labkit/src/rulers/CameraRulers.tsx
packages/labkit/src/rulers/guideSnap.ts
packages/labkit/src/rulers/rulersEntry.ts
packages/labkit/src/rulers/rulersPart.tsx

<!-- done: 7 findings, files read: 11 -->
