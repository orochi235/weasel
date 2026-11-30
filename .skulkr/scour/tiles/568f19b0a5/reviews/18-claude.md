# Findings: tiles

## A deferred bake that `trimInFlight` forgets lands fresh even though an edit met it while it was out
- where: packages/tiles/src/pyramid.ts:177 (TilePyramid.trimInFlight), packages/tiles/src/pyramid.ts:164 (arrive)
- scenario: a tile's bake answers null at frame 10, which records it in `inFlight`. The user pans away, and an edit at frame 20 meets the tile, so `dirty()` sets the entry's `dirtiedAt` to 20. Panning keeps adding deferred bakes until `inFlight` grows past `max(2 * workingSet, minCount)`, and the oldest entry, this one, is dropped. When the view comes back, `bake(key)` returns the payload of the job started at frame 10, from before the edit. `arrive` finds no `inFlight` entry, so it holds the tile as fresh and never rebakes it, and the edit's damage stays on screen. It should land stale, as it would have if the entry had survived. One fix: when an entry with `dirtiedAt >= 0` is trimmed, record that the key's next arrival is stale, or never trim a dirtied entry. Core's tile host keeps its own damage record (`createTileBakes(...).damaged`), which may hide this there, but the pyramid's contract alone allows it.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: forgetting an in-flight bake also forgets the edits that met it
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 1 findings, files read: 5 -->
