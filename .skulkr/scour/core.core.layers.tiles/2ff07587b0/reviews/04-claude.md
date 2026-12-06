## A part-baked tile the pyramid stops asking for is never canceled, so the canvas redraws every frame forever and holds its scratch target
- where: packages/core/src/core/layers/tileHost.ts:136 (layerFrame), packages/core/src/core/layers/tileSplit.ts:115 (bake)
- scenario: a large tile is being baked in parts (`part` set, `inFlight` true). Then the user zooms past `maxLevel` (`frame.live`: `pyramid.run` makes no bake calls), or pans until that tile is no longer wanted and everything else on screen is already held, so the order is empty. Nothing calls `bakes.bake` with another id and no damage arrives, so `part` is never canceled. Every frame then runs `if (frame.pending > 0 || frame.fading || l.bakes.inFlight) owes = true`, so `owesFrame()` stays true and the canvas keeps a frame loop running while nothing changes. The `TileBake`'s owned scratch target (`TileTextures.ownScratch`, multisampled, with stencil) is also held the whole time. Expected: a part bake nobody asks for again is dropped (canceled when a frame's run never asks for its key, or when `frame.live`), and it does not owe frames.
- evidence: read (pyramid.ts:105-108 and 141-149 call `bake` only for keys in `order`; `TileBakes.bake` is the only path to `cancel` besides `damaged`/`dispose`)
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts, packages/core/src/core/layers/tileSplit.ts
- size: function
- cause: part bake abandoned without cancel; inFlight drives owes
- confidence: likely

## A stale coarse stand-in counts as one tile in the draw-through share, so an edit can draw the whole layer live through a screen-sized clip
- where: packages/core/src/core/layers/tileHost.ts:146-149 (layerFrame)
- scenario: `frame.stale` includes the stale ancestors drawn as stand-ins (pyramid.ts `mark(anc)` in `drawsFor`). Suppose the screen's own tiles are missing (just zoomed in) and the one tile standing in is a coarse ancestor that an edit just dirtied. Then `editing.length === 1 <= max(1, onScreen * 0.25)` passes, and the layer is drawn live, clipped to that ancestor's bounds, which cover the whole screen and more. Every frame of the edit draws the full layer live, plus the quads. `DRAW_THROUGH_SHARE` is meant to cap how much of the screen is drawn live. Expected: measure the share by the area editing tiles cover on screen (or at the current level), not by how many tiles there are.
- evidence: read
- severity: low
- size: function
- cause: share counted in tiles of mixed levels
- confidence: likely

## `deps` going undefined for a frame drops the change detection for the next deps change
- where: packages/core/src/core/layers/tileHost.ts:107-108 (layerFrame)
- scenario: frame 1 deps `[a]`, frame 2 deps `undefined` (the layer's `deps` were removed for a render), frame 3 deps `[b]`. On frame 2, `l.deps = undefined`. On frame 3, `l.deps !== undefined` is false, so `depsMoved` is false and the tiles baked from `[a]` content keep showing `[b]`'s layer stale. Expected: frame 3 stales every tile (or a missing `deps` doesn't overwrite the last known deps).
- evidence: read
- severity: low
- size: line
- cause: last deps overwritten with undefined
- confidence: sure

## `TileBudgetOptions.tiles: 0` is ignored: the first tiled layer still bakes one tile a frame
- where: packages/core/src/core/layers/tileHost.ts:127-129 (layerFrame)
- scenario: `budget = { tiles: 0 }` (a caller pausing bakes). With `stats.baked === 0`, `spent` is false and `tiles: Math.max(1, share.tiles - stats.baked)` gives 1, so a tile is baked every frame. Same for `ms: 0`: `spent` needs `stats.baked > 0`, so the first layer still bakes. Expected: either honor 0 or document a minimum of one; tiles.ts's doc says "Tiles a frame may bake at most".
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/tileHost.ts, packages/core/src/core/layers/tiles.ts
- size: line
- cause: floor of 1 overrides configured max
- confidence: sure

## Files read
packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 4 findings, files read: 5 -->
