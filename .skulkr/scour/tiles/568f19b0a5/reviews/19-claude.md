## A bake already in flight is asked again every frame and spends the tile budget, so async bakes run one budget's worth at a time
- where: packages/tiles/src/pyramid.ts:181 (needs) and :128 (run, budget loop)
- scenario: a caller whose `bake` starts an async render and answers `null` until it lands, with `budget.tiles = 2` and ten tiles missing on screen. Frame 1 asks tiles 1–2 (both null, deferred). Frame 2: `needs` reads only the cache, so tiles 1–2 are still `'missing'` and lead the order again. Their re-asks fill the budget (`baked >= budget.tiles`), and tiles 3–10 are never asked until 1–2 arrive. The caller's queue never holds more than `budget.tiles` jobs, so async bakes are serialized behind the per-frame cap. `budget.tiles` exists to cap sync GPU work, which a re-ask of a pending bake costs nothing of. Expected: a key with a live `inFlight` entry (and no edit since it was asked) does not count against `budget.tiles`, or is skipped by `bakeOrder` and counted in `pending` instead.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: bakeOrder/needs ignore inFlight
- confidence: likely

## A non-finite `standInLevels` hangs a frame on the plane scheme when no ancestor is held
- where: packages/tiles/src/pyramid.ts:268 (ancestorHeld)
- scenario: `standInLevels: Infinity` (read as "search all the way up"). The plane scheme's `parentOf` never returns null, so for a missing tile with no held ancestor `i >= levels` is never true, and the loop runs `z` toward −∞ forever. The JSDoc for `parentOf` says it answers "null at the top", but the plane scheme never answers null. Expected: the search stops, at the floor level or at a finite cap.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts, packages/tiles/src/scheme.ts
- size: line
- cause: unbounded loop on option value
- confidence: sure

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 2 findings, files read: 5 -->
