## Nested parallax wrappers lose their sources' tile host
- where: packages/parallax/src/createParallaxLayer.ts:63 (createParallaxLayer)
- scenario: Wrap a parallax layer around another parallax layer whose world source declares tiles. The outer wrapper sees no immediate source with tiles, so drawLayers supplies no tile host and the inner source redraws live on every pan. The same source uses its tile pyramid when wrapped in a single plane.
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/render.ts
- size: function
- cause: tile-host negotiation stops at immediate sources
- confidence: sure

## Clearing an already-default plane option emits a redraw
- where: packages/parallax/src/createParallaxPlane.ts:53 (sameOpts)
- scenario: Create a plane with { pan: 0.4 }, subscribe a canvas, and call set({ zoom: undefined }). The zoom is already at its default, but the new own property causes the listener to fire despite the documented no-change behavior. The same occurs for anchor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absent and undefined defaults compared as distinct
- confidence: sure

## Live parallax subscriptions can leave listeners registered after an error
- where: packages/parallax/src/createParallaxLayer.ts:66 (createParallaxLayer)
- scenario: Mount a layer with a live ParallaxSource whose subscribe fails after a child has registered its listener. The wrapper throws without giving the caller a teardown, and the child can still request repaints. On unmount, a child teardown that throws also prevents the plane listener from being removed, so later plane updates can reach the unmounted canvas. The core subscription helper already supports both failure cases when all sources are passed together.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: plane subscription is outside the shared cleanup
- confidence: sure

## A negative bleed can leave one copy in an empty range
- where: packages/parallax/src/tileRange.ts:24 (tileRange)
- scenario: Use the negative bleed supported by createTiledLayer's empty-axis path, with period 100, visible span [40, 60], and bleed -20. The adjusted start is 60 and end is 40, yet both floor to cell 0. The layer calls the source for one copy even though the adjusted range is empty. The same empty range is rejected if it straddles a cell boundary.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inverted span checked only after quantization
- confidence: sure

## Files read
packages/parallax/src/createParallaxLayer.ts
packages/parallax/src/createParallaxPlane.ts
packages/parallax/src/createTiledLayer.ts
packages/parallax/src/index.ts
packages/parallax/src/pbt.fixture.ts
packages/parallax/src/tileRange.ts

<!-- done: 4 findings, files read: 6 -->
