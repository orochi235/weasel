## A tile whose bake was restarted after an edit still arrives marked stale, so it is baked a second time
- where: packages/tiles/src/pyramid.ts:105 (TilePyramid.dirty), packages/tiles/src/pyramid.ts:182 (arrive)
- scenario: tileHost's bake (`packages/core/src/core/layers/tileSplit.ts`) answers null while a tile is part-baked, and `bakes.damaged(hit)` throws the part away when an edit meets it (or `cancel()` when another key is asked), so the next `bake(key)` starts over from post-edit content. The pyramid still sets the in-flight record's `dirtiedAt` in `dirty()`/`dirtyAll()`, and `arrive` marks the finished, already-current tile stale, which `needs` then rebakes after the one-frame hold. Every edit that meets a tile mid-bake costs one extra full bake of that tile (and keeps `pending` > 0 a frame longer). The pyramid assumes a null bake keeps its pre-edit work; its one caller discards it. One of the two should change: the bake contract says which, or `dirty` should clear the in-flight record when the caller restarts.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts, packages/core/src/core/layers/tileSplit.ts
- size: function
- cause: in-flight staleness assumed, caller discards damaged part-bakes
- confidence: likely

## Trimming in-flight records drops their edit marks, so an old bake can arrive as fresh
- where: packages/tiles/src/pyramid.ts:194 (trimInFlight)
- scenario: a caller whose `bake` keeps finishing work it was asked for (the contract allows that: "Bakes that answered null and may yet arrive"). The view pans past more than max(2·workingSet, 128) tiles that answered null, an edit meets one of the oldest, and `trimInFlight` forgets that record. When the view returns and `bake(key)` hands back the pre-edit payload, `arrive` finds no record and holds it as fresh. It is never rebaked until another edit meets it. Dropping the record should keep its dirt, or the arrival should count as stale when no record exists for a tile asked before the last edit.
- evidence: read
- severity: low
- size: function
- cause: edit mark lives only in a bounded side table
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 2 findings, files read: 5 -->
