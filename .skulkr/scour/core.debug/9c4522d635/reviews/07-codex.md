## The frame panel covers the layer list on narrow canvases
- where: packages/core/src/debug/createDebugOverlayLayer.ts:89 (buildDebugOverlayCommands)
- scenario: Enable both layers and fps, as with ?debug=all, on a 320px canvas with a layer named selection-handles. The left frame panel and right layer panel both start at y=8 and their combined widths exceed the available width. The frame background and text paint over the layer list instead of keeping both panels readable.
- evidence: read
- severity: low
- fix: packages/core/src/debug/overlayPanels.ts
- size: function
- cause: independent panel placement without collision checks
- confidence: sure

## Resizing the canvas redraws the previous viewport with the wrong extent
- where: packages/core/src/debug/createDebugOverlayLayer.ts:318 (emitViewport)
- scenario: Pan on a 600px-wide canvas with viewport debugging enabled, then resize it to 400px without another gesture. The origin still comes from the recorded start camera, but the outline is computed from the new width, so it describes a different world region from the viewport the gesture started in.
- evidence: read
- severity: low
- fix: packages/core/src/debug/types.ts, packages/core/src/debug/createDebugSink.ts, packages/routing/src/vocabulary.ts, packages/core/src/interactions/actions/defaults/viewportDragPan.ts, packages/core/src/interactions/actions/defaults/viewportWheelPan.ts, packages/core/src/interactions/actions/defaults/viewportZoom.ts, packages/core/src/interactions/actions/defaults/touchZoom.ts
- size: design
- cause: viewport record omits capture dimensions
- confidence: sure

## Drawing debug text leaves a canvas font registration behind
- where: packages/core/src/debug/overlayPanels.ts:22 (debugText)
- scenario: In an app with no registered fonts, enable the layers overlay, paint once, then unmount the canvas. The text helper adds an explicit global canvas font hold and discards the release callback. The family stays registered after the last debug overlay goes away, including under a fallback policy that would otherwise stop serving it.
- evidence: read
- severity: low
- fix: packages/core/src/debug/useDebugSink.ts, packages/core/src/canvas/renderDebugSnapshot.ts
- size: design
- cause: registration ownership has no teardown
- confidence: sure

## Long layer IDs clip the beginning of every layer row
- where: packages/core/src/debug/overlayPanels.ts:95 (emitLayersPanel)
- scenario: Turn on layers on a 240px-wide canvas with a descriptive custom layer ID of 40 characters. The width of that one row makes the panel's left edge negative, so even short rows lose their indices and the beginnings of their IDs. The layer panel should keep row starts visible and fit long rows to the available width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded width used as a right-anchor offset
- confidence: sure

## A registered layer can paint over the debug overlay
- where: packages/core/src/debug/createDebugOverlayLayer.ts:42 (createDebugOverlayLayer)
- scenario: Register an opaque screen-space layer through the canvas extension API, then enable fps. The stack puts registered extras after the debug layer, and alwaysOn keeps the debug layer visible without raising its draw order. The extra covers the frame panel that is documented to sit above the canvas's layers.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useLayerStack.ts
- size: line
- cause: debug layer inserted before registered extras
- confidence: sure

## Hitboxes reported by input actions disappear before the overlay draws
- where: packages/core/src/debug/useDebugSink.ts:85 (beginDebugFrame)
- scenario: A custom action takes the documented routing debug dep, calls recordHitbox for the tested region, and updates the scene to trigger the next paint. beginDebugFrame clears that array before the overlay snapshots it, so input-time reports never reach the overlay. Hitboxes generated during the draw survive, which makes the same recording API behave differently between the two paths.
- evidence: read
- severity: medium
- fix: packages/core/src/debug/createDebugSink.ts, packages/routing/src/vocabulary.ts
- size: design
- cause: input and paint records share a prepaint reset
- confidence: sure

## Reordering equivalent debug options loses the last viewport record
- where: packages/core/src/debug/useDebugSink.ts:36 (useDebugSink)
- scenario: Pan with an inline debug config of { viewport: true, fps: true }, then rerender with the same options supplied in the opposite property order. JSON.stringify produces a different key, replacing the sink and clearing the last pan and FPS history even though neither feature changed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: insertion-order-sensitive content key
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
