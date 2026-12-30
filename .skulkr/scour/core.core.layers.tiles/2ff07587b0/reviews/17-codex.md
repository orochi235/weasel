## Abandoned frames retain damage feeds after their layers are removed
- where: packages/core/src/core/layers/tileHost.ts:300 (abandonFrame)
- scenario: A frame drains a scene's damage feed, then a later build step throws. The next successful frame renders a replacement scene with its own feed. The old feed and its damage boxes stay in `carried` for the life of the canvas. Repeating the sequence retains a growing set of retired scenes' feeds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: carried damage is removed only when its feed is read again
- confidence: sure

## Disposal keeps the last frame's damage feeds and boxes reachable
- where: packages/core/src/core/layers/tileHost.ts:310 (dispose)
- scenario: Draw a tiled scene and close its frame, then dispose the host while keeping a reference to it. The last scene's feed and damage boxes remain reachable through `damageRead` even though the host has released that scene's tiles.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dispose omits the frame damage map
- confidence: sure

## A split bake consumes a clip level needed by legal layer commands
- where: packages/core/src/core/layers/tileSplit.ts:115 (drawn)
- scenario: A consumer layer emits seven nested clip groups, the renderer's documented limit per target. Its whole bake can draw them. The first cold split bake adds an eighth stencil clip around the same commands and throws, so the layer can disappear when tiling is enabled.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/bakeTile.ts
- size: design
- cause: the bake partition uses the same stencil clip stack as the layer
- confidence: sure

## Drawing through a tile consumes an extra clip level on screen
- where: packages/core/src/core/layers/tileQuads.ts:68 (tileCommandsFor)
- scenario: A tiled consumer layer draws six nested clip groups inside an enclosing scene clip. Its bakes fit the renderer's clip limit and the live layer fits on screen. A preview using `over`, or a localized edit triggering draw-through, adds another clip and makes the screen render throw at the eighth clip.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts, packages/renderer/src/draw/clip.ts
- size: design
- cause: draw-through spends one of the layer's stencil levels
- confidence: sure

## A backdrop composite in a live preview is cut off at tile boundaries
- where: packages/core/src/core/layers/tileHost.ts:284 (layerFrame)
- scenario: A tiled layer normally draws paths and uses the documented `over` callback for a proposed object excluded from its bakes. The proposal adds a group using `copy`, which applies across the enclosing clip even where that group has no paint. The bake's backdrop check never sees the proposal, so the host clips the live commands to the preview's tile spots and leaves the backdrop outside those spots intact. The documented full live fallback would let the operator reach the original enclosing clip.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileQuads.ts
- size: function
- cause: backdrop detection runs only on bake commands
- confidence: sure

## The bounds option incorrectly says that omitting it disables stand-ins
- where: packages/core/src/core/layers/tiles.ts:36 (TileOptions.bounds)
- scenario: Leave `bounds` unset, let a view finish baking at scale 1, then zoom to scale 2 under a one-tile budget. The pyramid draws held level-0 tiles as stand-ins where level-1 tiles are missing. The option comment says those spots have no stand-in, even though only the pinned floor was removed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the bounds comment conflates a pinned floor with any held stand-in
- confidence: sure

## Framebuffer-coordinate shaders restart at every baked tile
- where: packages/core/src/core/layers/tileHost.ts:136 (bakeWithoutBackdrop)
- scenario: A tiled world layer fills the viewport with a custom shader whose color depends on raw `gl_FragCoord.x`, as exercised in `packages/renderer/src/retain/contentBounds.shader.test.ts`. A live draw runs the gradient once across the viewport. Each tile bake starts with its own framebuffer origin, so the gradient jumps at every tile seam and slides with the tiles when panned. The renderer already declines retained surfaces for the same command.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/bakeTile.ts
- size: design
- cause: tile eligibility ignores shaders whose framebuffer coordinates cannot be preserved
- confidence: sure

## Files read

packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileQuads.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 7 findings, files read: 6 -->
