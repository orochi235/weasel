## The frame panel covers the layer list on narrow canvases
- where: packages/core/src/debug/createDebugOverlayLayer.ts:89 (buildDebugOverlayCommands)
- scenario: Open a narrow canvas with ?debug=all and a layer named selection-overlay. The layer list starts at the upper right and the frame panel is painted over it from the upper left. At 320 CSS pixels these panels can share the same space, obscuring layer names and timing values.
- evidence: read
- severity: medium
- fix: packages/core/src/debug/overlayPanels.ts
- size: function
- cause: independent panel placement without collision handling
- confidence: sure

## Editing a highlight list in place leaves the recorder using the previous IDs
- where: packages/core/src/debug/createDebugSink.ts:33 (isHighlighted)
- scenario: Give the sink and overlay a shared config with highlight set to a string array containing `a`, with bounds and IDs off. Change that array's first element to `b`, begin the next frame, and record both nodes' bounds. The sink still records only `a` while the overlay asks for `b`, so the highlight disappears.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recorder caches IDs by array identity while the painter reads current contents
- confidence: sure

## Debug text leaves a global canvas-font registration behind
- where: packages/core/src/debug/overlayPanels.ts:23 (debugText)
- scenario: In an app that has not registered the debug font, enable the FPS panel, let it draw, and then disable debugging or unmount the canvas. The font remains explicitly enrolled in the app-wide canvas-font registry because the disposer returned by registerCanvasFont was discarded.
- evidence: read
- severity: low
- fix: packages/core/src/debug/useDebugSink.ts
- size: design
- cause: font registration acquired inside draw without a release path
- confidence: sure

## Long layer IDs clip the layer list off the left edge
- where: packages/core/src/debug/overlayPanels.ts:95 (emitLayersPanel)
- scenario: On a 240 CSS pixel canvas, a layer with a 40-character ID makes the list over 300 pixels wide. The right-edge alignment places the panel and the start of every row outside the left edge. Shorter layer IDs in the same list can disappear entirely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: right alignment uses the unconstrained width of the longest row
- confidence: sure

## ID-buffer reads are counted as repaints when the canvas uses tiles
- where: packages/core/src/debug/createDebugOverlayLayer.ts:43 (createDebugOverlayLayer)
- scenario: Enable FPS on a canvas with a tiled layer, paint once, then call readIds on that frame. The on-demand ID reader in useCanvasPaint.ts rebuilds the layers without the tile host and calls the same debug overlay draw callback. That callback records an extra timestamp even though the displayed canvas did not repaint, skewing the next visible FPS and frame interval.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useCanvasPaint.ts, packages/core/src/debug/useDebugSink.ts
- size: design
- cause: repaint clock is updated during command generation
- confidence: sure

## The override hook promises that the input type survives an override
- where: packages/core/src/debug/override.ts:26 (useDebugOverride)
- scenario: Pass `false` to useDebugOverride, then call its setter with `{ fps: true }`. After the state update the hook still types `debug` as `false`, while it returns the enabled config object. A consumer can similarly read a literal `true` type for a feature that the override set to false.
- evidence: read
- severity: low
- fix:
- size: design
- cause: cast to the input type after a merge that can replace it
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

<!-- done: 6 findings, files read: 12 -->
