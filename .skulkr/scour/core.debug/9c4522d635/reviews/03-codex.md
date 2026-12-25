## The FPS panel covers the layer list when both features are enabled
- where: packages/core/src/debug/overlayPanels.ts:84 (emitFramePanel)
- scenario: Open a narrow canvas with `?debug=all` and a stack with a long layer ID. The layer list extends left from the right edge while the timing table extends right from the left edge at the same y coordinate. The FPS background and text overpaint the layer list where they intersect. Both readouts should remain legible together.
- evidence: read
- severity: medium
- fix: packages/core/src/debug/createDebugOverlayLayer.ts
- size: function
- cause: independently anchored panels with no shared layout
- confidence: sure

## ID reads on tiled canvases count as visible repaints in the FPS panel
- where: packages/core/src/debug/createDebugOverlayLayer.ts:47 (createDebugOverlayLayer)
- scenario: Enable FPS on a tiled canvas and call an ID reader between visible paints. The tiled path in `useCanvasPaint` saves a lazy `drawLayers` call for the ID readers, and `useIdReaders` invokes it through `last.commands()`. This builds the overlay and appends a timestamp even though the screen was not repainted. The next FPS sample includes that extra timestamp.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useCanvasPaint.ts, packages/core/src/debug/useDebugSink.ts
- size: design
- cause: repaint accounting in reusable command construction
- confidence: sure

## The debug font remains explicitly registered after the last overlay is gone
- where: packages/core/src/debug/overlayPanels.ts:22 (debugText)
- scenario: Enable the layer list on a canvas that has no prior registration for the overlay font, then disable debugging or unmount the canvas. The first text command takes an explicit font hold and discards its release function. The font still appears in the global canvas font registry and can be served even under a restrictive fallback policy after the overlay is gone.
- evidence: read
- severity: low
- fix: packages/core/src/debug/useDebugSink.ts, packages/core/src/canvas/renderDebugSnapshot.ts
- size: design
- cause: font registration ownership lost during drawing
- confidence: sure

## The debug override hook promises the input type after changing the value
- where: packages/core/src/debug/override.ts:26 (useDebugOverride)
- scenario: A caller passes the literal `false` to the hook and applies `{ bounds: true }` through its returned setter, as the inspector can do. The next render returns an object typed as `false`. The same cast also preserves a literal flag type even if the inspector flips that flag.
- evidence: read
- severity: low
- fix: none beyond the file above
- size: design
- cause: unchecked cast to input type after override merge
- confidence: sure

## The previous viewport outline changes size when the canvas is resized
- where: packages/core/src/debug/createDebugOverlayLayer.ts:318 (emitViewport)
- scenario: Pan on an 800-pixel-wide canvas, then shrink it to 400 pixels without another pan or zoom. The latest viewport record survives, but its outline is calculated using the new width and covers only half the viewport that the gesture started from. The outline should retain the original viewport extent and project it through the current view.
- evidence: read
- severity: low
- fix: packages/core/src/debug/types.ts, packages/core/src/debug/createDebugSink.ts, packages/routing/src/vocabulary.ts, packages/core/src/interactions/actions/defaults/viewportDragPan.ts, packages/core/src/interactions/actions/defaults/viewportWheelPan.ts, packages/core/src/interactions/actions/defaults/viewportZoom.ts, packages/core/src/interactions/actions/defaults/touchZoom.ts
- size: design
- cause: current canvas dimensions used for a historical viewport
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

<!-- done: 5 findings, files read: 12 -->
