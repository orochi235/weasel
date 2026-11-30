## A bake forgotten by trimInFlight loses any edit made while it was out, so its stale result is held as fresh
- where: packages/tiles/src/pyramid.ts:190 (trimInFlight), packages/tiles/src/pyramid.ts:176 (arrive), packages/tiles/src/pyramid.ts:79 (dirty)
- scenario: An async `bake` answers null for tile A, which adds an inFlight entry. A long pan asks for many more tiles, each answering null, and entries are removed only when a payload arrives. Once inFlight passes max(2·workingSet, minCount), trimInFlight drops the entries asked for longest ago, A among them. The user edits A's area: `dirty` finds no inFlight entry for A, and no held tile. The user pans back, `bake(A)` hands over the payload it finished from the pre-edit content, and `arrive` finds no entry for A, so it puts the payload with `stale: false`. The tile shows the old content until some later edit touches it. The edit should instead mark the arrival stale, or forgetting the entry should make the next arrival count as unknown, i.e. stale.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: forgotten in-flight bake loses its dirty mark
- confidence: likely

## planeFloor picks a level coarser than documented when floorTiles > 2
- where: packages/tiles/src/scheme.ts:148 (planeFloor)
- scenario: The level is `floor(log2(floorTiles·tilePx/span)) - 1`. At that level the span covers at most floorTiles/2 tiles, so the box meets at most floorTiles/2 + 1 tiles a side. The finest level that meets at most floorTiles a side is `floor(log2((floorTiles-1)·tilePx/span))`. With floorTiles=2 the two formulas agree. With floorTiles=4 and span = 0.7·tilePx, the code picks z=2, where the span meets at most 3 tiles a side. z=2 is the finest level that fits, so here the result is right. With span = 0.55·tilePx, the code picks z = floor(log2(7.27)) - 1 = 1, but at z=2 the span covers 2.2 sides, meets at most 4 tiles, and fits the bound. The doc promises the finest level that spans at most floorTiles a side, so the floor comes out one level blurrier than documented.
- evidence: read
- severity: low
- size: line
- cause: "-1" tuned for floorTiles=2 only
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 2 findings, files read: 5 -->
