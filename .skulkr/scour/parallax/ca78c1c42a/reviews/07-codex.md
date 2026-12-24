## A failed plane subscription leaves source listeners attached
- where: packages/parallax/src/createParallaxLayer.ts:67 (createParallaxLayer)
- scenario: A source subscribes successfully and a custom live plane throws during subscribe → mounting fails and the source keeps its listener, where the wrapper should release it on failure.
- evidence: read
- severity: low
- size: line
- cause: live plane subscription bypasses shared rollback
- confidence: sure

## A throwing source cleanup prevents the live plane from unsubscribing
- where: packages/parallax/src/createParallaxLayer.ts:68 (createParallaxLayer)
- scenario: A mounted wrapper has a live plane and a source whose unsubscribe throws → unmount removes the source subscriptions but leaves the plane listener attached, so subsequent plane updates still notify it.
- evidence: read
- severity: low
- size: line
- cause: sequential cleanup without failure isolation
- confidence: sure

## Nested parallax wrappers lose or share their tile pyramids
- where: packages/parallax/src/createParallaxLayer.ts:63 (createParallaxLayer)
- scenario: Wrap two parallax planes, each using a distinct tiled background with the same local layer ID, in an outer parallax wrapper → with only nested tiled sources, the outer wrapper never requests a tile host and both backgrounds draw live. Adding a directly tiled source activates the host, but the two nested backgrounds then submit the same ID under the outer wrapper's namespace and share a pyramid. Each plane should receive its own tile namespace.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/render.ts
- size: function
- cause: tile host detection and scoping stop at the outer wrapper
- confidence: sure

## Periodic wrapping silently disables a source's tile pyramid
- where: packages/parallax/src/createTiledLayer.ts:136 (createTiledLayer)
- scenario: Use a world-space background with `tiles` and damage tracking as the source of a repeating layer → the canvas never sees that it needs a tile host, and the copy loop rebuilds the background's commands for every copy on every repaint. Even when a sibling activates the host, the copy loop bypasses tile rendering and its damage tracking.
- evidence: read
- severity: medium
- size: design
- cause: periodic copies bypass source tile dispatch
- confidence: sure

## An overshrunk cell can still produce a visible copy
- where: packages/parallax/src/tileRange.ts:26 (tileRange)
- scenario: Use negative bleed to shrink the cells, as the tiled-layer tests do, with period 100, bleed −60, and a visible range of [20, 80] → the adjusted bounds [80, 20] both map to cell 0 and the function returns copy 0. Shrinking a 100-unit cell by 60 at each edge leaves no content interval, so no copy should be drawn.
- evidence: read
- severity: low
- size: line
- cause: range calculation assumes a nonempty cell after bleed
- confidence: sure

## Files read

packages/parallax/src/createParallaxLayer.ts
packages/parallax/src/createParallaxPlane.ts
packages/parallax/src/createTiledLayer.ts
packages/parallax/src/index.ts
packages/parallax/src/pbt.fixture.ts
packages/parallax/src/tileRange.ts

<!-- done: 5 findings, files read: 6 -->
