## The frame panel hides the layer list despite space for a layer row
- where: packages/core/src/debug/overlayPanels.ts:169 (emitPanels)
- scenario: On a 220 × 122 CSS-pixel canvas, enable FPS and layers with at least six frame rows and a long layer ID that forces stacking. Seven frame rows fit alone. Reserving two rows leaves five frame rows and only 20 pixels for the layer panel, whose first row takes 22. The result hides the whole layer list. Reserving three rows leaves the four required FPS rows and enough space to show a layer row with the existing margins.
- evidence: read
- severity: low
- fix: packages/core/src/debug/overlayPanels.ts
- size: function
- cause: reservation omits panel padding and gap
- confidence: sure

## A narrow canvas clips the FPS numbers
- where: packages/core/src/debug/overlayPanels.ts:120 (framePanelLines)
- scenario: Enable FPS on a 120-pixel-wide canvas, such as a narrow editor pane, after the first timed paint. The panel budget is 13 characters. Even the shortest formatted frame rows have 22 characters and create a 157.2-pixel-wide panel starting at x=8. Ordinary values such as 60.00 extend past the canvas. The frame panel needs a compact layout that keeps its measurements visible at that width.
- evidence: read
- severity: low
- fix: packages/core/src/debug/overlayPanels.ts
- size: function
- cause: minimum column widths exceed available width
- confidence: sure

## Bounds drawn in a CanvasView are outlined through the root camera
- where: packages/core/src/debug/createDebugOverlayLayer.ts:206 (emitBounds)
- scenario: Enable bounds on a canvas and mount a CanvasView at x=300, then have a layer visible only in that view call its documented draw-envelope getDebug().recordBounds for a node at x=10. With both cameras at identity, the view paints the node at x=310 while the root overlay draws the box at x=10. CanvasView passes the surface sink through viewEnvelope and translates the inset only when composing its drawing. The recording carries no view or screen placement. IDs and highlights drawn from the same bounds have the same problem.
- evidence: read
- severity: medium
- fix: packages/core/src/debug/types.ts, packages/core/src/debug/createDebugSink.ts, packages/routing/src/vocabulary.ts, packages/core/src/canvas/drawEnvelope.ts, packages/core/src/canvas/CanvasView.tsx
- size: design
- cause: bounds records lack the producing view's placement
- confidence: sure

## A resize before the first drag sample changes the previous-viewport outline
- where: packages/core/src/debug/createDebugSink.ts:99 (createDebugSink)
- scenario: Press to start a pan on a 600-pixel-wide canvas, resize it to 400 pixels before delivering the first drag update, and allow the resize paint to run. viewportDragPan captures the starting camera at press but first records from panTo. The sink stamps the first sample with 400 and keeps that width for the rest of the drag. The documented previous-viewport outline should use the 600-pixel width from the start of the gesture.
- evidence: read
- severity: low
- fix: packages/core/src/debug/types.ts, packages/routing/src/vocabulary.ts, packages/core/src/interactions/actions/defaults/viewportDragPan.ts, packages/core/src/interactions/actions/defaults/touchZoom.ts
- size: design
- cause: first sample substitutes for gesture start
- confidence: likely

## A worker's previous draw calls are counted again on a page-only repaint
- where: packages/core/src/debug/frameStats.ts:23 (frameStatsOf)
- scenario: Enable FPS on a worker-backed scene and repaint the page overlay after a worker paint has completed, for example when changing an overlay highlight. useWorkerStack reads frameTiming immediately, which returns the latest completed worker paint even if the worker has not painted for the current update. frameStatsOf adds those older draw calls to the current page paint's total and marks the total complete. The worker value needs its own sample identity or a separate latest-worker readout so it cannot be mistaken for work from the timed page paint.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/useWorkerStack.ts, packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts, packages/core/src/debug/types.ts, packages/core/src/debug/overlayPanels.ts
- size: design
- cause: aggregation mixes asynchronous paint samples
- confidence: sure

## Turning a debug feature off and back on can resurrect its old records
- where: packages/core/src/debug/useDebugSink.ts:53 (useDebugSink)
- scenario: Record a viewport pan, hide the canvas so it stops painting, and commit a change from { viewport: true, layers: true } to { layers: true } and back before showing it. Both commits reuse the sink. The off commit only publishes flags, and createDebugSink clears the viewport record only if beginFrame runs while the flag is off. On the first paint after showing the canvas, the old pan reappears. A committed feature disable should discard its persistent records even when no paint occurs while disabled. Snap and FPS histories use the same deferred reset.
- evidence: read
- severity: low
- fix: packages/core/src/debug/createDebugSink.ts
- size: function
- cause: feature reset depends on an intervening paint
- confidence: sure

## Wide CJK layer IDs overrun their panel and the right canvas edge
- where: packages/core/src/debug/overlayPanels.ts:38 (panelWidth)
- scenario: Enable the layer list for a layer with a Japanese ID such as 地形道路建物境界. The panel is positioned against the right margin using 6.6 pixels for each UTF-16 code unit. On a system with an ordinary full-width Japanese fallback face, each of these glyphs at 11 px is roughly 11 pixels wide. The text extends beyond its background and the right edge despite the row passing the character budget. The size and truncation need to use the displayed advance.
- evidence: read
- severity: low
- fix: packages/core/src/debug/overlayPanels.ts
- size: function
- cause: character count assumes uniform Latin glyph widths
- confidence: likely

## Files read

packages/core/src/debug/createDebugOverlayLayer.ts
packages/core/src/debug/createDebugSink.ts
packages/core/src/debug/defaultTheme.ts
packages/core/src/debug/features.ts
packages/core/src/debug/flag.ts
packages/core/src/debug/frameStats.ts
packages/core/src/debug/index.ts
packages/core/src/debug/overlayPanels.ts
packages/core/src/debug/override.ts
packages/core/src/debug/parseDebugFlags.ts
packages/core/src/debug/types.ts
packages/core/src/debug/useDebugSink.ts

<!-- done: 7 findings, files read: 12 -->
