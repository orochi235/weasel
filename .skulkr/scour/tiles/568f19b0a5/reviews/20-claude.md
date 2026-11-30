## A bake still in flight when `clear()` runs arrives later as a fresh tile, with content from before the clear
- where: packages/tiles/src/pyramid.ts:163 (clear), packages/tiles/src/pyramid.ts:177 (arrive)
- scenario: `bake(k)` returns null at frame 5, so the caller's async bake is now running against the old content. The caller then calls `pyramid.clear()` because the document changed, and `clear()` empties `inFlight`. At frame 9, `bake(k)` hands back the payload it baked earlier. `arrive` finds no `inFlight` entry, returns false, and the cache holds the tile as fresh. The pre-clear content stays on screen until some later edit happens to touch that tile. A bake that was out during the clear should arrive stale. One way: keep the `inFlight` entries and set their `dirtiedAt` to the current frame instead of deleting them.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: line
- cause: clear forgets which bakes are outstanding
- confidence: likely

## `trimInFlight` drops in-flight bakes that an edit already touched, so their old content arrives marked fresh
- where: packages/tiles/src/pyramid.ts:189 (trimInFlight)
- scenario: An entry leaves `inFlight` only when its tile arrives. A long pan asks for many tiles that return null and then leave the screen before they arrive, so `inFlight` grows to `max(2·workingSet, 128)` and the oldest entries get trimmed. Take a tile k whose bake went out, then was edited (`dirty` set its entry's `dirtiedAt`), then had its entry trimmed. When the view comes back and `bake(k)` returns the pre-edit payload, `arrive` sees no entry and holds it as fresh. The edit's damage never redraws on k. The entry should be kept, or k marked stale, rather than the dirtied flag being lost.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: bounded table forgets the dirty flag
- confidence: likely

## Zoomed out past the floor's level, the floor cannot stand in for missing tiles, and the screen flashes empty
- where: packages/tiles/src/pyramid.ts:245 (drawsFor → ancestorHeld / finerHeld)
- scenario: `planeFloor` pins tiles at about the level where the content fits one tile. Zoom out until the content takes a small part of the screen, and the view level drops 3 or more levels coarser than the floor. `ancestorHeld` searches only coarser levels, and it returns null once a level is coarser than `floorLevel`. `finerHeld` searches only `finerLevels` (default 2) down. So the floor tiles that hold the content are never found, and every missing on-screen tile draws nothing until its own bake lands, one tile per frame at the budget's minimum. `TilePyramidOptions.floor` says the floor is there "so something can always stand in". That should hold here, for example by drawing the floor tiles under any `at` they overlap when the floor is finer than `level`.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: stand-in search is not bounded by floor depth
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 3 findings, files read: 5 -->
