## Adding or removing a tiled layer's deps can leave obsolete pixels cached
- where: packages/core/src/core/layers/tileHost.ts:150 (layerFrame)
- scenario: A mounted layer keeps its ID and tile options but switches from a static draw with no deps to a draw with deps for newly loaded data. Since the previous deps were undefined, all previously baked tiles remain fresh and the visible content stays old. Removing deps during a content change has the same problem.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing dependency lists excluded from comparison
- confidence: sure

## Explicitly undefined budget fields override their defaults
- where: packages/core/src/core/layers/tileHost.ts:67 (shareOf)
- scenario: A caller builds a budget with `ms: preferences.tileBakeMs` where the optional setting is unset. The spread puts undefined over the default and the host pauses baking, leaving a cold tiled layer blank instead of baking with the documented 10 ms default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spread overwrites defaults with undefined
- confidence: sure

## Tile bakes omit the plane flag passed to live draws
- where: packages/core/src/core/layers/tileSplit.ts:113 (drawn)
- scenario: A consumer follows the documented plane contract and checks dims.inPlane to decide whether to apply its camera-relative offset. The live draw gets true, but both whole and split bakes get undefined despite receiving a plane-space view. When tiles replace the live draw the offset is applied again.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts
- size: function
- cause: bake dimensions discard plane metadata
- confidence: sure

## The first busy layer can indefinitely starve later layers of bakes
- where: packages/core/src/core/layers/tileHost.ts:165 (layerFrame)
- scenario: With a one-tile shared budget, pan a large tiled backdrop continuously so it has a missing tile every frame while a later tiled layer has a cold cache. The backdrop takes the only slot each frame and the later layer remains blank, even though the host repeatedly schedules frames for its pending tiles.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shared slots always granted in fixed draw order
- confidence: sure

## A later layer gets the first-bake time allowance again
- where: packages/core/src/core/layers/tileSplit.ts:157 (bake)
- scenario: With a 10 ms shared budget and a spare tile slot, the first layer can spend 9.5 ms before the next layer is visited. The next layer is admitted with 0.5 ms left but its first part gets a 2 ms allowance, so it can knowingly run an estimated 1.8 ms part past the shared deadline. The whole-tile fit check also grants a fresh 2 ms floor to new bakes.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts
- size: function
- cause: first-bake guarantee is local to a bake call
- confidence: sure

## Finer stand-in quads are omitted from the stand-in count
- where: packages/core/src/core/layers/tileQuads.ts:64 (tileCommandsFor)
- scenario: Zoom out from a settled finer level while the new coarser tile is missing. The painter issues each finer tile over its own bounds inside the coarser spot, so the payload ID equals the quad ID and the count stays zero for those quads. Host stats promise to count finer as well as coarser stand-ins.
- evidence: read
- severity: low
- fix:
- size: line
- cause: compares payload against quad extent instead of screen spot
- confidence: sure

## A pending split bake requests frames even when baking is paused
- where: packages/core/src/core/layers/tileHost.ts:178 (layerFrame)
- scenario: Pause tile baking with a zero budget after a costly tile has started and before it finishes. Even with no fades, inFlight asks for another frame although the paused host will never advance that bake. The host draws an unnecessary frame before the part ages out and is canceled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pause guard applies only to pending pyramid work
- confidence: sure

## Files read
packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileQuads.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts
<!-- done: 7 findings, files read: 6 -->
