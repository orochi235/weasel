## A failed plane subscription leaves source listeners attached
- where: packages/parallax/src/createParallaxLayer.ts:66 (createParallaxLayer)
- scenario: Subscribe a parallax layer with an already subscribed source and a custom ParallaxSource whose subscribe throws during setup. The wrapper throws without calling the source cleanup, leaving redraw callbacks attached with no cleanup handle returned to the caller.
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/redrawSource.ts if the shared helper needs adapting
- size: function
- cause: plane subscription bypasses shared rollback
- confidence: sure

## A source cleanup failure prevents plane cleanup
- where: packages/parallax/src/createParallaxLayer.ts:68 (createParallaxLayer)
- scenario: Unmount a layer using createParallaxPlane and a source whose unsubscribe throws. The shared source cleanup finishes its own list and rethrows, skipping offPlane, so subsequent plane updates still call the removed layer's redraw listener.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: plane cleanup bypasses shared error handling
- confidence: sure

## Clearing an already-default option emits a redraw
- where: packages/parallax/src/createParallaxPlane.ts:55 (sameOpts)
- scenario: Create a plane with { pan: 1 }, subscribe, and call set({ zoom: undefined }) when resetting zoom. Zoom already uses the default, but sameOpts compares key presence and emits despite the documented no-change behavior.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: omitted and explicitly cleared options compare unequal
- confidence: sure

## Nesting a parallax plane silently disables its tile pyramid
- where: packages/parallax/src/createParallaxLayer.ts:63 (createParallaxLayer)
- scenario: Put a world layer with tiles inside a parallax wrapper, then use that wrapper as the sole source of another parallax wrapper. The outer getter sees no immediate source with tiles, so drawLayers supplies no tile host and the grandchild redraws live on every camera move. The same tiled source uses its pyramid with one wrapper. Forwarding also needs a child namespace so sibling wrappers can reuse their own source IDs.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/render.ts
- size: function
- cause: only immediate tile options request a tile host
- confidence: sure

## A negative bleed can leave a tile visible after the range becomes empty
- where: packages/parallax/src/tileRange.ts:24 (tileRange)
- scenario: Use the negative bleed supported by the tiled-layer regression test, with period 100, bleed -10, and a visible span from 20 to 30 on one axis. The contracted start is 30 and end is 20. Flooring both to index 0 returns one copy, so createTiledLayer draws although that axis is empty.
- evidence: read
- severity: low
- fix:
- size: line
- cause: emptiness checked after quantizing the endpoints
- confidence: sure

## The recording fixture emits an invisible rectangle
- where: packages/parallax/src/pbt.fixture.ts:56 (recordingSource)
- scenario: Use recordingSource in a renderer-backed parallax property and pan the view. Its sole path has neither a fill nor a stroke, so the source paints no pixels despite the fixture's promise to draw a rectangle. Command-count checks still see the rectangle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixture path has no paint
- confidence: sure

## Files read

packages/parallax/src/createParallaxLayer.ts
packages/parallax/src/createParallaxPlane.ts
packages/parallax/src/createTiledLayer.ts
packages/parallax/src/index.ts
packages/parallax/src/pbt.fixture.ts
packages/parallax/src/tileRange.ts

<!-- done: 6 findings, files read: 6 -->
