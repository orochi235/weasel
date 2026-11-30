# Findings: tiles

## A forgotten in-flight bake loses the edit that met it, so a pre-edit payload arrives marked fresh
- where: packages/tiles/src/pyramid.ts:177 (trimInFlight), with pyramid.ts:164 (arrive)
- scenario: an async baker (`bake` answers null, then the payload on a later call) and a fast pan or zoom that leaves more than `max(2 * workingSet, minCount)` bakes outstanding. An edit's `dirty(box)` records `dirtiedAt` on the in-flight entry. Then `trimInFlight` drops the entries asked longest ago, and the edit mark goes with them. When the view returns and `bake(key)` hands back the payload baked before the edit, `arrive` finds no entry, holds the tile with `stale: false`, and the pre-edit content is drawn as current and never rebaked. It should either keep entries that carry an edit mark, or treat a payload for a forgotten key as stale, for example by recording the last `dirty` frame that met each dropped key.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: edit marks dropped with the in-flight bound
- confidence: likely

## Re-asking in-flight bakes uses up `budget.tiles`, so an async baker never has more than `budget.tiles` bakes in flight
- where: packages/tiles/src/pyramid.ts:116 (run, bake loop), with pyramid.ts:193 (needs)
- scenario: the baker is async (`bake` answers null until the payload is ready), for example a worker pool that can run 8 bakes at once, with `budget.tiles: 4`. A missing tile whose bake is out stays `'missing'`, so it heads the order every frame. Each `bake(key)` that answers null still counts `baked++` and fills the tile cap, but it did no GPU work, which is the thing `budget.tiles` exists to cap. The first four tiles nearest the center take the whole budget every frame until they arrive, and every other wanted tile waits behind them, so half the pool sits idle. A null answer for a key already in `inFlight` should not count against `budget.tiles`.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: line
- cause: null re-asks counted as baked tiles
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 2 findings, files read: 5 -->
