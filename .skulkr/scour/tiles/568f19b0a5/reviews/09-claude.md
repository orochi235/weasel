# Findings: tiles

## An edit made while a deferred bake is out is forgotten once `trimInFlight` (or `clear`) drops the entry, and the pre-edit payload lands fresh
- where: packages/tiles/src/pyramid.ts:212 (trimInFlight), packages/tiles/src/pyramid.ts:153 (clear), packages/tiles/src/pyramid.ts:197 (arrive)
- scenario: tile k's `bake` answers null at frame 1 (the job keeps running in the caller). The view pans away, and an edit meets k, so `dirty` sets `b.dirtiedAt`. Over the next frames more than `max(2·workingSet, 128)` other bakes are deferred, so `trimInFlight` drops k's entry as the oldest. When the view returns, `bake(k)` hands back the finished pre-edit payload. `arrive` finds no entry and holds it as fresh, so the old content shows until some later edit meets k. Dropping the entry should land the tile stale, or tell the caller to cancel the job. `clear()` has the same gap, though core's tileHost disposes its bakes beside it.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: the edit is recorded only on an inFlight entry, which trimming discards
- confidence: likely

## `standInLevels: Infinity` hangs the frame on the plane scheme
- where: packages/tiles/src/pyramid.ts:276 (ancestorHeld)
- scenario: `new TilePyramid({ scheme: createPlaneScheme(), standInLevels: Infinity, … })` with an on-screen tile that has no held ancestor. Plane `parentOf` never returns null, and `i >= levels` is never true, so the loop walks z → −∞ forever. Once z − 1 stops changing, it spins on the same key. Expected: a search bounded at the scheme's top or the floor level.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts, packages/tiles/src/scheme.ts
- size: line
- cause: the loop bound relies on a finite `levels` or a scheme with a top
- confidence: sure

## A view coarser than the floor's level by more than `finerLevels` gets no stand-in
- where: packages/tiles/src/pyramid.ts:244 (drawsFor), packages/tiles/src/pyramid.ts:285 (finerHeld)
- scenario: when zoomed far out, the view's level L is below the pinned floor level F, with F − L > 2 (default `finerLevels`). For a missing tile at L, `ancestorHeld` only looks upward, and the floor is finer than L. `finerHeld` stops 2 levels down, before F. So the tile draws nothing until its own bake lands, even though the pinned floor holds that content. The floor promises "something can always stand in", but here it can't. Expected: let the floor tiles be reached below `finerLevels`, as `ancestorHeld` already does above `standInLevels`.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: the floor exemption covers only the upward search
- confidence: likely

## `planeFloor` returns no floor for content whose bounds are a point
- where: packages/tiles/src/scheme.ts:147 (planeFloor)
- scenario: `planeFloor(scheme, 512, [5, 5, 5, 5])` hits `!(span > 0)` and returns `[]`. A line of no width gets a floor through the quarter-tile extension a few lines below, but a point gets none. A pyramid over a single dot or a zero-size shape then has no pinned floor, and `floorLevel` is Infinity. Expected: give a point the same extension on both axes at some level.
- evidence: read
- severity: low
- fix: packages/tiles/src/scheme.ts
- size: function
- cause: the zero-span early return comes before the zero-side extension
- confidence: sure

## `TileStream.dispose` leaves payloads unreleased and `held` populated when one `release` throws
- where: packages/tiles/src/stream.ts:107 (dispose)
- scenario: the caller's `release` throws for the first held tile, for example because a texture was already lost. The loop stops, the remaining payloads are never released, and `held.clear()` never runs. Because `disposed` is already true, nothing releases them later. `pump` got a `finally` for a throwing release or onError (213573d39c), but `dispose` and `trim` did not.
- evidence: read
- severity: low
- fix: packages/tiles/src/stream.ts
- size: function
- cause: no try/finally around the per-tile release in dispose and trim
- confidence: sure

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 5 findings, files read: 5 -->
