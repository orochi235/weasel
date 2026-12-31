## A paint can expose input records for a feature that has already been disabled
- where: packages/core/src/debug/createDebugSink.ts:122 (createDebugSink.beginFrame)
- scenario: With hitbox recording enabled, close a paint, record a hitbox from input, change the sink's live config to disable hitboxes, and begin the next paint. The held hitbox remains in the snapshot for that paint, even though the feature is off. The retention path should drop records for disabled features.
- evidence: read
- severity: low
- fix:
- size: function
- cause: held records are promoted without checking the current flags
- confidence: sure

## Narrow canvases cut the frame panel's numeric readings off at the right edge
- where: packages/core/src/debug/overlayPanels.ts:120 (framePanelLines)
- scenario: Enable FPS on a 140 CSS pixel wide embedded canvas. The panel has room for 16 characters within its margins, but even the minimum five-character label plus fixed-width columns produces 22 characters. The panel extends beyond the canvas and cuts off the end of the CPU time and its unit. The readout should fit the available width while keeping its values readable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-width columns exceed the available width even after label clipping
- confidence: sure

## The stacked layer list disappears when the layout reserves too little height for its first row
- where: packages/core/src/debug/overlayPanels.ts:168 (emitPanels)
- scenario: On a 240 by 108 CSS pixel canvas with no viewport readout, enable FPS and layers with enough layer rows to force stacking and fill the frame panel. The frame has six row slots and gives up two, leaving four frame rows. The layer box starts at y=80 and has 20 pixels before the bottom margin. Its first row needs 22 pixels with padding, so the entire layer list is omitted. The reservation should account for the inter-panel gap and the second panel's padding, and preserve the frame rows when the layer list cannot fit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: two row slots reserve 28 pixels for a gap, padding and first row that require 30
- confidence: sure

## A resize before the first pinch update changes the recorded starting viewport
- where: packages/core/src/debug/createDebugSink.ts:99 (createDebugSink.recordViewport)
- scenario: Start the built-in touch zoom on a 400-pixel-wide canvas, resize and repaint it at 600 pixels while both fingers are still down, then move them. The action captured its starting view on gesture start but first calls recordViewport on movement. The sink stamps the old view with the 600-pixel paint size, so the outline shows a larger world area than the gesture started from.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/defaults/touchZoom.ts, packages/routing/src/vocabulary.ts
- size: design
- cause: starting dimensions are captured on first movement rather than at gesture start
- confidence: sure

## Disabling and re-enabling a feature between paints restores stale viewport, snap and FPS data
- where: packages/core/src/debug/useDebugSink.ts:55 (useDebugSink)
- scenario: Leave layers on, record a viewport move, then commit viewport off and back on before the next canvas paint. Both commits use the same sink and only publish flags. No beginFrame sees viewport off, so the next paint shows the move from before the toggle. The same sequence preserves old snap markers or FPS history. A committed disable should discard that feature's retained state.
- evidence: read
- severity: medium
- fix: packages/core/src/debug/createDebugSink.ts
- size: function
- cause: clearing retained feature state depends on an intervening paint
- confidence: sure

## A narrow viewport panel hides the vertical pan delta
- where: packages/core/src/debug/createDebugOverlayLayer.ts:338 (emitViewport)
- scenario: Pan by 40 pixels horizontally and 100 pixels vertically on a 180 CSS pixel wide canvas with viewport debugging enabled. The available 23 characters cannot hold the single fixed-width pan row. emitPanels clips the tail, dropping the complete vertical delta and the unit even when there is height for two rows. The pan readout should preserve both deltas.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pan has no narrow-width row layout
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
