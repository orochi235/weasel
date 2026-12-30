## Origin markers drift away from nodes on parallax layers
- where: packages/core/src/debug/createDebugOverlayLayer.ts:262 (emitOrigins)
- scenario: In the Parallax demo, enable origins and pan right by 100 world units at unit scale. A node on the hills layer moves 40 CSS pixels left because its layer uses a pan factor of 0.4, but its origin marker moves 100 pixels left. The scene painter records the plane pose's origin and the overlay projects it through the outer camera. The marker should stay at the node's painted origin.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts, packages/routing/src/vocabulary.ts, packages/core/src/debug/types.ts, packages/core/src/debug/createDebugSink.ts
- size: design
- cause: origin records lose their plane's projection
- confidence: sure

## The viewport panel cuts off the Y values for an ordinary non-uniform zoom
- where: packages/core/src/debug/createDebugOverlayLayer.ts:338 (emitViewport)
- scenario: Zoom from scales {x: 1, y: 2} to {x: 1.5, y: 3} on a 240 px canvas with viewport debugging enabled. The X and Y readouts are emitted as one roughly 60-character row, so the Y readout is beyond the right edge. Both axes' values should be readable at this width, such as on separate rows.
- evidence: read
- severity: low
- fix: packages/core/src/debug/overlayPanels.ts
- size: function
- cause: viewport readout always uses one unbounded row
- confidence: sure

## Paint stats report page draw calls as the whole canvas total in worker mode
- where: packages/core/src/debug/frameStats.ts:14 (frameStatsOf)
- scenario: Enable fps on a SceneCanvas whose scene layer is rendered by a worker. paintPageRun appends renderer stats to the timed runs, while paintWorkerRun only sends and syncs the frame. The debug panel and snapshot report a whole-paint draw-call count and per-layer breakdown that omit the worker-painted scene. The totals should include worker-rendered layers or be identified as page-only.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerStack.ts, packages/core/src/debug/useDebugSink.ts, packages/core/src/debug/types.ts, packages/core/src/debug/overlayPanels.ts
- size: design
- cause: timing aggregation has no representation for worker runs
- confidence: sure

## Clipping a layer name can cut an emoji in half
- where: packages/core/src/debug/overlayPanels.ts:54 (clip)
- scenario: On a 240 px canvas, the layer panel truncates a row to 32 characters. Give the first layer an ID starting with 26 ASCII letters and then an emoji, followed by more text. The four-character `[0] ` prefix puts the emoji's first surrogate at index 30, so the row keeps that surrogate alone before the ellipsis. The clipped row should contain complete characters.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: clipping slices UTF-16 code units
- confidence: sure

## The layer list can be placed below the visible canvas
- where: packages/core/src/debug/overlayPanels.ts:143 (emitPanels)
- scenario: Enable fps and layers on a 240 × 140 canvas with six timed layers. The ten-row frame panel ends at y=156. When the two panels are too wide to fit side by side, the first layer-list row starts below y=164, so toggling fps hides the entire list. The layout should account for the available height and leave room for visible layer rows.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: panel placement checks horizontal overlap only
- confidence: sure

## Composited layers lose their individual command-build timings
- where: packages/core/src/debug/frameStats.ts:19 (frameStatsOf)
- scenario: Enable fps and use a layerGroups entry to composite two visible layers together. drawLayers accumulates the two layers' build times into one group span. frameStatsOf treats each span as a layer, so the individual layers disappear from the per-layer timing panel even though their build times were measured separately. Each layer's build cost should remain visible, with shared dispatch cost attributed to the group.
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/render.ts, packages/core/src/debug/types.ts, packages/core/src/debug/overlayPanels.ts
- size: design
- cause: dispatch spans double as the per-layer build-time inventory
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
