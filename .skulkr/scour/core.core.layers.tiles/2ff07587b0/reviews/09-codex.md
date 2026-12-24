## Tile bakes omit the plane flag that live drawing receives
- where: packages/core/src/core/layers/tileSplit.ts:113 (drawn)
- scenario: A tiled layer with a non-null plane uses the documented dims.inPlane flag to choose plane-space drawing. render.ts supplies the flag to layerFrame, and live draws see it, but both full and partial bakes construct fresh dimensions without it. The same layer can bake canvas-space content and switch to plane-space content when drawing live.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts
- size: function
- cause: bake dimensions drop plane context
- confidence: sure

## Adding a dependency list leaves tiles from the old layer content valid
- where: packages/core/src/core/layers/tileHost.ts:150 (layerFrame)
- scenario: A caller replaces a tiled layer under the same id and tile size, changing its drawing and adding a deps callback that returns the new document id. With no damage feed, l.deps is undefined from the previous draw, so depsMoved is false. The new list is saved, later frames see the same list, and the held textures can show the previous drawing indefinitely.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dependency comparison requires both lists to exist
- confidence: sure

## An explicit undefined budget field overrides its documented default
- where: packages/core/src/core/layers/tileHost.ts:67 (shareOf)
- scenario: A canvas forwards an optional tile count directly as tileBudget={{ tiles: configuredTileCount }}. With no configured count, the default should permit four bakes, but spreading the budget replaces four with undefined. The positivity check pauses all bakes, so a cold tiled layer stays blank.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: budget spread overwrites defaults with undefined
- confidence: sure

## Tile planning time can let another bake start after the shared deadline
- where: packages/core/src/core/layers/tileHost.ts:173 (layerFrame)
- scenario: One layer has already baked, and a second layer enters layerFrame with 1 ms remaining. Its on-screen and floor planning takes over 1 ms, for example with a large layer and a bounds callback that walks its content. The host passes the budget snapshot from before planning. TilePyramid.run starts its timer after planning and admits its first request regardless of elapsed time. The split baker can then start a part or an expensive fixed-cost whole bake even though the canvas budget is exhausted and another bake already ran.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bake admission uses remaining time captured before planning
- confidence: sure

## Files read

packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileQuads.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 4 findings, files read: 6 -->
