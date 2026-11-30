## A bake dropped from the in-flight table loses its edit mark, so a tile an edit met while baking is held as fresh
- where: packages/tiles/src/pyramid.ts:194 (TilePyramid.trimInFlight), with arrive at :180
- scenario: a bake answers null, so `defer` records it in `inFlight`. While it is out, `dirty(box)` meets the tile and sets `dirtiedAt`. If more than `max(2 × workingSet, minCount)` bakes are outstanding (a wide view baking slowly, or a pan that leaves many unfinished bakes behind), `trimInFlight` deletes the entry asked for longest ago, edit mark and all. When that bake's payload later arrives through `bake(key)`, `arrive` finds no entry and holds the tile as not stale, so content from before the edit shows as current and nothing schedules a rebake. Expected: an entry that carries an edit mark should either be kept, or its arrival should still be held stale (for example, keep a bounded set of ids whose bakes were dirtied).
- evidence: read
- severity: low
- size: function
- cause: eviction discards the dirtiedAt state that arrive depends on
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 1 findings, files read: 5 -->
