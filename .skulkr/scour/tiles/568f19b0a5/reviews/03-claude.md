## Forgotten in-flight bakes lose the edits that met them, so a pre-edit payload is held as fresh
- where: packages/tiles/src/pyramid.ts:181 (trimInFlight), with arrive at :167
- scenario: the caller's `bake` is async. It answers null while a job runs and hands back the finished payload on a later `bake(key)` call. The user pans across many tiles, so more than `max(2*workingSet, minCount)` bakes are deferred, and `trimInFlight` drops the oldest entries. An edit then meets one of the dropped tiles. `dirty()` marks only `inFlight` entries and held tiles, so this edit is recorded nowhere. The user pans back, and `bake(key)` returns the job's pre-edit payload. `arrive` finds no `inFlight` entry, so it answers false and the tile is held as not stale. It shows pre-edit content until some later edit happens to meet it. It should arrive stale: an entry with no record should count as possibly dirtied, or an edit should keep a record for keys whose bakes are still out.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: forgetting an in-flight entry also forgets the edits that met it
- confidence: likely

## planeFloor answers no floor for point-sized content, so nothing can stand in
- where: packages/tiles/src/scheme.ts:148 (planeFloor)
- scenario: the content bounds collapse to a point (a single dot, or one zero-size node) → `span` is 0 → it returns `[]`. The pyramid then pins no floor, and while a zoomed-in tile is missing, `ancestorHeld` finds nothing past `standInLevels` → blank. The zero-length-side widening two lines below already handles a line (one zero side). A point needs the same treatment on both axes, at some chosen level, rather than an empty floor.
- evidence: read
- severity: low
- size: function
- cause: early return on zero span runs before the widening of degenerate sides
- confidence: sure

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 2 findings, files read: 5 -->
