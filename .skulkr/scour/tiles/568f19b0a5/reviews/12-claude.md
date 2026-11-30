## `TilePyramid.clear()` forgets in-flight bakes, so a bake asked before the clear arrives after it as a fresh tile
- where: packages/tiles/src/pyramid.ts:149 (clear)
- scenario: frame N asks `bake(k)`, which returns null and is recorded in `inFlight`. The caller then calls `pyramid.clear()` because the content changed. Its own async bake of `k` still finishes. On the next `run`, `bake(k)` returns that payload, and `arrive` finds no `inFlight` record, so the tile is held clean and drawn at alpha 1 even though it shows content from before the clear. The pyramid tracks edits made during a bake for exactly this case (`dirtiedAt` on the `inFlight` record), but `clear` throws those records away instead of keeping them marked dirty. Core's `tileHost` is not affected today, because it disposes its bakes beside every `clear`; any other caller with async bakes is.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: line
- cause: clear drops inFlight instead of marking it dirty
- confidence: likely

## `trimInFlight` drops the edit record of a bake that can still arrive, so its pre-edit payload is held as fresh
- where: packages/tiles/src/pyramid.ts:174 (trimInFlight)
- scenario: more than `max(2 * workingSet, minCount)` bakes have answered null and are still pending (for example, a long fling over a large layer with slow async bakes). The ones asked longest ago are deleted from `inFlight`. An edit then meets one of those tiles, and `dirty()` finds no record to mark. When the tile comes back into view, the caller's finished bake returns the pre-edit payload, `arrive` sees no record and treats it as clean, and the edit never shows until some later edit meets the tile again.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: in-flight bound forgets dirt of live bakes
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 2 findings, files read: 5 -->
