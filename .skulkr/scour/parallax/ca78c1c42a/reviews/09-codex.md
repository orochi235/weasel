## A failed plane subscription leaves child listeners attached
- where: packages/parallax/src/createParallaxLayer.ts:67 (createParallaxLayer)
- scenario: A child subscribes to a redraw emitter and a custom live plane throws during subscription. The wrapper propagates the error without returning a disposer, and the child can still trigger redraws. The failed subscription should undo the child registration.
- evidence: read
- severity: medium
- size: function
- cause: missing subscription rollback
- confidence: sure

## A throwing child disposer skips the live plane's disposer
- where: packages/parallax/src/createParallaxLayer.ts:68 (createParallaxLayer)
- scenario: A live plane and a child both subscribe successfully. The child throws during teardown, so the wrapper exits before detaching the plane listener. Later plane updates still notify the removed wrapper's listener. Both disposers should run.
- evidence: read
- severity: medium
- size: function
- cause: sequential teardown without error isolation
- confidence: sure

## Nested parallax layers lose their tile pyramids
- where: packages/parallax/src/createParallaxLayer.ts:63 (createParallaxLayer)
- scenario: A parallax wrapper is used as a source of another wrapper, with a world layer carrying raster tile options inside the inner wrapper. In a canvas containing only the outer wrapper, its tilesWithin flag is false, so no tile host reaches the inner world layer and it redraws directly on camera motion. The outer wrapper should propagate the tile requirement and the inner wrapper should receive its own cache namespace.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/render.ts
- size: function
- cause: tile capability checked only on immediate leaf sources
- confidence: sure

## Clearing an already absent optional plane setting triggers a redraw
- where: packages/parallax/src/createParallaxPlane.ts:53 (sameOpts)
- scenario: Create a plane with { pan: 0.5 }, then call set({ zoom: undefined }) to reset zoom to its default. It was already at the default, but adding an own undefined key changes the returned snapshot and notifies subscribers. A reset of an already absent option should preserve the snapshot and skip notification.
- evidence: read
- severity: low
- size: function
- cause: own-key presence treated as an option change
- confidence: sure

## A negative bleed can leave a copy after shrinking the visible range to empty
- where: packages/parallax/src/tileRange.ts:25 (tileRange)
- scenario: The tiled layer's negative-bleed test covers an axis emptied by shrinking the visible span. With a visible y span of [0, 80], y period 100 and y bleed -50, the shrunken interval is [50, 30]. Both ends floor to copy 0, so the wrapper draws it despite the empty interval. An empty interval should yield to < from.
- evidence: read
- severity: low
- size: line
- cause: endpoints bucketed before checking for an empty interval
- confidence: sure

## Files read

packages/parallax/src/createParallaxLayer.ts
packages/parallax/src/createParallaxPlane.ts
packages/parallax/src/createTiledLayer.ts
packages/parallax/src/index.ts
packages/parallax/src/pbt.fixture.ts
packages/parallax/src/tileRange.ts

<!-- done: 5 findings, files read: 6 -->
