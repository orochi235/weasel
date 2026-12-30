## A fresh viewport gesture can inherit the previous gesture's canvas size
- where: packages/core/src/debug/createDebugSink.ts:99 (recordViewport)
- scenario: Pan from view A, reset the view to A through the canvas view API, resize the canvas and let it paint, then pan again from A. The second pan inherits the first pan's outline dimensions because the two starting views compare equal. The outline should describe the resized viewport at the start of the second pan.
- evidence: read
- severity: low
- fix: packages/routing/src/vocabulary.ts, packages/core/src/interactions/actions/defaults/viewportDragPan.ts
- size: design
- cause: gesture identity inferred from starting view
- confidence: sure

## Between-paint recording drops all but one hit region of the same kind
- where: packages/core/src/debug/createDebugSink.ts:73 (recordHitbox)
- scenario: An input action testing an affordance with several handle regions records a hitbox for each region under the affordance ID and kind `handle`, the same key used by `composeAffordanceLayer` for its regions. When these calls arrive between paints, the next paint shows only the last region. The same sequence during paint displays every region. Replacing a prior input sample needs to preserve all regions in the latest sample.
- evidence: read
- severity: low
- fix: packages/routing/src/vocabulary.ts
- size: design
- cause: record key conflates distinct regions
- confidence: sure

## The frame panel reports page-renderer totals as whole-paint totals in worker mode
- where: packages/core/src/debug/frameStats.ts:14 (frameStatsOf)
- scenario: Enable `fps` on a canvas whose scene is painted by a render worker. `paintPageRun` adds its render stats to the timing list, while `paintWorkerRun` only requests a worker frame. The panel shows a `paint` total without the worker's draw calls or CPU work and has no row for the worker-painted scene. The whole-paint total should include that work or identify its scope.
- evidence: read
- severity: medium
- fix: packages/core/src/debug/useDebugSink.ts, packages/core/src/debug/overlayPanels.ts, packages/core/src/canvas/renderWorker/workerStack.ts
- size: design
- cause: timing input lacks renderer coverage information
- confidence: sure

## An active override can freeze the canvas's base debug flags
- where: packages/core/src/debug/override.ts:35 (useDebugOverride)
- scenario: Pass a stable `DebugFlags` object with `bounds: true` to SceneCanvas, set an inspector highlight, then change the object's `bounds` field to false and rerender. The memo keeps the old merged object and bounds stay visible until an override dependency changes. Without the override, `useDebugSink` reads the updated content on the same rerender.
- evidence: read
- severity: low
- fix:
- size: line
- cause: merged flags memoized by base object identity
- confidence: sure

## The viewport readout covers layer rows on a short canvas
- where: packages/core/src/debug/overlayPanels.ts:143 (emitPanels)
- scenario: On a 240 by 140 CSS-pixel canvas, enable `fps`, `layers`, and `viewport`, with two layer timings and a layer ID long enough to use the available width. The frame panel has six rows and ends at y=100, so the layer list starts at y=108. The viewport readout starts at y=110 and paints over the first layer row. The panels should account for the remaining vertical space before placing rows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: panel placement ignores height and bottom reservation
- confidence: sure

## The viewport panel cuts off the y-axis readout in a narrow canvas
- where: packages/core/src/debug/overlayPanels.ts:147 (emitPanels)
- scenario: Enable `viewport` on a 240 CSS-pixel canvas and zoom a view whose x and y scales differ. The readout puts both axis ratios and scale transitions on a single line wider than the canvas, so the y-axis values run off the right edge. Both axes' values should remain readable, such as on separate rows.
- evidence: read
- severity: low
- fix: packages/core/src/debug/createDebugOverlayLayer.ts
- size: function
- cause: single-line viewport panel has no width constraint
- confidence: sure

## Truncating a panel label can split an emoji into an invalid character
- where: packages/core/src/debug/overlayPanels.ts:54 (clip)
- scenario: In the layer list on a 160 CSS-pixel canvas, `panelChars` allows 20 UTF-16 code units. An ID of `abcdefghijklmn😀-layer` puts the high surrogate at offset 18 in the displayed row after its `[0] ` prefix. The slice keeps only that surrogate before the ellipsis. The label should end at a character boundary.
- evidence: read
- severity: low
- fix:
- size: function
- cause: truncation uses UTF-16 code-unit offsets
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
