## The FPS panel extends past the right edge of a narrow canvas
- where: packages/core/src/debug/overlayPanels.ts:120 (framePanelLines)
- scenario: Enable FPS on a 150 CSS-pixel-wide canvas. The budget is 18 characters, but the five-character minimum label plus 17 characters of numeric columns produces a 22-character row. The panel extends to x=165.2 and clips the timing readout. The panel should adapt its columns to the available width.
- evidence: read
- severity: medium
- fix: packages/core/src/debug/overlayPanels.ts
- size: function
- cause: minimum row width exceeds the available width
- confidence: sure

## Stacking the panels can hide all layer rows despite room for one
- where: packages/core/src/debug/overlayPanels.ts:168 (emitPanels)
- scenario: On a 300×105 CSS-pixel canvas with FPS and layers enabled, at least five frame rows and one layer row, no viewport panel, and widths that require stacking, frame capacity is five. The frame takes all five rows. Four frame rows would use 64 pixels and leave exactly 22 pixels for a layer panel after the 8-pixel gap, enough for one row. The layer panel should get that row.
- evidence: read
- severity: low
- fix: packages/core/src/debug/overlayPanels.ts
- size: function
- cause: stacked panel reservation uses row counts in place of pixel heights
- confidence: sure

## The layer overflow summary can extend past the canvas edge
- where: packages/core/src/debug/overlayPanels.ts:171 (emitPanels)
- scenario: Enable layers alone on a 70×52 CSS-pixel canvas with at least three layers. The layer rows are clipped to six characters, then fitting the panel to two rows adds an unclipped eight-character “…” summary. The x position is calculated from the narrower rows and the summary reaches past the right edge. Apply the width budget to the summary as well.
- evidence: read
- severity: low
- fix: packages/core/src/debug/overlayPanels.ts
- size: line
- cause: overflow summary bypasses horizontal clipping
- confidence: sure

## The FPS panel disappears as soon as paint statistics become available
- where: packages/core/src/debug/overlayPanels.ts:167 (emitPanels)
- scenario: Enable FPS on a 400×75 CSS-pixel canvas, which has room for three rows. The initial two-row FPS panel fits. The next repaint has a previous paint to report and increases the minimum to four, dropping the entire panel despite room for the rate, interval and one more row.
- evidence: read
- severity: low
- fix: packages/core/src/debug/overlayPanels.ts
- size: function
- cause: adding paint stats raises the minimum above a usable panel height
- confidence: sure

## An intervening viewport record can overwrite an ongoing gesture's starting size
- where: packages/core/src/debug/createDebugSink.ts:99 (recordViewport)
- scenario: A caller follows DebugSink.recordViewport's documented use of a stable gesture object for successive samples. It records the first pinch sample at a width of 600 pixels, paints at a resized width of 800, records a separate wheel zoom, then records another pinch sample with its original from view and gesture object, as touchZoom does. The sink gives this sample the new width because it only compares with the latest record. The outline should still use the pinch's 600-pixel starting width.
- evidence: read
- severity: low
- size: function
- cause: starting size is retained only for the last record
- confidence: sure

## A failed canvas paint counts toward the repaint rate
- where: packages/core/src/debug/createDebugSink.ts:116 (beginFrame)
- scenario: Keep FPS on when the renderer cannot bind because the context is temporarily lost. useCanvasPaint opens the debug frame before binding, so a bind that returns null still adds a paint timestamp even though the canvas painted nothing. If it recovers within the rate window, the panel's rate includes the failed attempts while its paint-cost row still comes from successful paints.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/useCanvasPaint.ts, packages/core/src/debug/useDebugSink.ts, packages/core/src/debug/types.ts
- size: function
- cause: cadence stamps are recorded before render success is known
- confidence: sure

## The paint draw count can combine costs from different frames as if they were one
- where: packages/core/src/debug/frameStats.ts:23 (frameStatsOf)
- scenario: In worker mode with FPS on, change the scene so a worker run moves from 100 draws to 10. The page sends the updated frame and immediately reads the worker's latest completed timing, which can still say 100. frameStatsOf adds that timing to the new page-side draw calls and marks the aggregate complete. The worker row can carry its last measured cost, but the one-paint total needs matching measurements or an indication that the current worker cost is unavailable.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/useWorkerStack.ts, packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts, packages/core/src/debug/types.ts, packages/core/src/debug/overlayPanels.ts
- size: design
- cause: latest worker timing has no frame identity in the aggregation
- confidence: sure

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
