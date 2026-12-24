## A plane-layer bake drops the documented inPlane flag
- where: packages/core/src/core/layers/tileSplit.ts:113 (drawn)
- scenario: A custom tiled layer supplies a plane and uses dims.inPlane to decide whether to apply its camera-relative offset. Its live draw-through gets inPlane from drawTiledLayer, but both whole and split bakes get only bake: true, so they apply the offset again to the already plane-local view. Switching between tiles and live makes the content jump.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts
- size: function
- cause: bake dimensions discard the plane flag
- confidence: sure

## Changing whether a tiled layer has deps leaves old pixels in its tiles
- where: packages/core/src/core/layers/tileHost.ts:150 (layerFrame)
- scenario: Replace a tiled layer with the same ID and tile size, changing its draw from a static background with no deps to a data-driven background with deps. The first dependency list is stored without invalidating the cached background, and subsequent frames with that same list keep showing the old background. Removing deps has the same problem, and also leaves the prior dependency baseline stored.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: invalidation only compares two present dependency lists
- confidence: sure

## An earlier tiled layer can permanently starve later layers
- where: packages/core/src/core/layers/tileHost.ts:165 (layerFrame)
- scenario: Two tiled layers share a one-tile frame budget. While the first layer keeps panning into uncached areas, it spends the sole attempt every frame. The second layer can be stationary in its own plane with an empty cache, but it never bakes a tile or displays its contents even though it keeps requesting frames.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the shared budget is always allocated in draw order
- confidence: sure

## An unstarted tile bake can be recorded as edited mid-bake
- where: packages/core/src/core/layers/tileSplit.ts:144 (bake)
- scenario: While a costly tile is being baked in parts, pan to expose another tile that cannot fit as a whole bake. The pyramid records the new key as asked before this branch declines it. Edit the new tile while the original bake is still running. The damage marks the unstarted bake in the ledger, but only the original tile can be canceled by damaged(). When the new tile finally bakes from current content, the pyramid marks its fresh payload stale and queues an unnecessary second bake.
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/tileHost.ts, packages/tiles/src/pyramid.ts
- size: design
- cause: deferred requests and started bakes have the same status
- confidence: sure

## An optional budget value passed through as undefined pauses all baking
- where: packages/core/src/core/layers/tileHost.ts:67 (shareOf)
- scenario: A Canvas caller passes tileBudget={{ ms: settings.tileBakeMs }} with an optional numeric setting. When the setting is unset, the host spreads undefined over the documented 10 ms default and treats the budget as paused. A cold tiled canvas therefore stays blank until the caller supplies a numeric override.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: object spread overwrites defaults with undefined
- confidence: sure

## Files read

packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileQuads.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 5 findings, files read: 6 -->
