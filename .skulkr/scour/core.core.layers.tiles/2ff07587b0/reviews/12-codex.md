## Adding dependencies to a tiled layer can leave its old content cached indefinitely
- where: packages/core/src/core/layers/tileHost.ts:150 (layerFrame)
- scenario: Draw a fixed layer with no deps, then give the same layer ID new content and its first deps array. With the same damage source, depsMoved is false because there is no previous array, and the new array becomes the baseline. Existing visible tiles can keep showing the old content until independently invalidated.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: dependency comparison skips the transition from absent to present
- confidence: sure

## An explicitly undefined budget field overrides its documented default
- where: packages/core/src/core/layers/tileHost.ts:67 (shareOf)
- scenario: Pass a budget containing ms from an optional setting that is unset. The spread replaces the 10 ms default with undefined and the positive-budget check pauses all bakes. An unset setting should use the default.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: object spread preserves undefined overrides
- confidence: sure

## Tile bakes omit the plane flag promised to layer draws
- where: packages/core/src/core/layers/tileSplit.ts:113 (drawn)
- scenario: A tiled parallax layer uses the documented dims.inPlane flag to skip applying its camera adjustment a second time. The live draw receives true, but the whole and split bakes construct fresh dims without the flag. The baked layer can therefore jump when a tile replaces a live region.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts
- size: function
- cause: bake dimensions drop the source plane flag
- confidence: sure

## Non-bake work uses up the shared bake time allowance
- where: packages/core/src/core/layers/tileHost.ts:163 (layerFrame)
- scenario: The first tiled layer has a cheap pending bake and then spends 12 ms drawing a live overlay. With a 10 ms bake budget and fewer than four bake requests so far, a later layer gets no bake allowance even though almost all of its bake time is available. If the first layer has pending work every frame, the later layer can remain blurry or blank.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: subtracting frame wall time instead of elapsed bake time
- confidence: sure

## A paused tile budget can still request frames solely for a partial bake
- where: packages/core/src/core/layers/tileHost.ts:178 (layerFrame)
- scenario: Pause baking with tiles set to 0 while a large tile is unfinished and there are no active fades or edits. The next frame does no baking, but the partial bake survives the one-frame prune grace period and sets owesFrame. That causes an extra paint for work the paused budget cannot run.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: the in-flight scheduling check bypasses the pause guard
- confidence: sure

## Files read

packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileQuads.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 5 findings, files read: 6 -->
