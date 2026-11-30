# Findings: tiles

## `planeFloor` pins no floor for content whose bounds are a single point
- where: packages/tiles/src/scheme.ts:145 (planeFloor)
- scenario: `planeFloor(scheme, 512, [10, 10, 10, 10])` (content that is one dot, or a lone point whose bounds don't include its stroke): `span` is 0, so `!(span > 0)` returns `[]`. The pyramid has no floor, `floorLevel` is `Infinity`, and once the view is more than `standInLevels` from any held tile nothing stands in. The code just below already handles a side of zero length for a line (it pads it by a quarter tile); a box with both sides zero has the same fix but is turned away first.
- evidence: read
- severity: low
- fix: packages/tiles/src/scheme.ts
- size: line
- cause: early return checks for zero span before the degenerate-side padding runs
- confidence: sure

## Async bakes still in flight use up each frame's tile budget, so new bakes wait until they land
- where: packages/tiles/src/pyramid.ts:142 (TilePyramid.run), packages/tiles/src/pyramid.ts:214 (bakeOrder)
- scenario: the `bake` callback starts async work and returns `null` until it is done. The tile stays `missing`, so every frame `bakeOrder` puts it ahead of the rest (floor first, then missing on-screen tiles, nearest first), and each `bake(key)` that returns `null` counts `baked++` against `budget.tiles`. With `budget.tiles = 4` and four bakes in flight at the front of the order, no fifth tile is ever asked for until one of the four arrives. In practice `budget.tiles` becomes a concurrency cap on async bakes, and the further tiles plus the ring start in batches rather than streaming in. A `null` answer from a bake that is already running costs no GPU or clock time, yet it is charged as a bake.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: deferred (null) bakes are counted against the per-frame tile cap
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 2 findings, files read: 5 -->
