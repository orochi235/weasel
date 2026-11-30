## Re-asking an in-flight bake uses up the frame's tile budget, so an async baker runs only `budget.tiles` bakes at once
- where: packages/tiles/src/pyramid.ts:146 (TilePyramid.run)
- scenario: the bake callback is async: it starts a job and answers null until the job is done, and that takes several frames. With `budget.tiles = 4` and 20 missing tiles on screen, frame 1 asks for keys 1–4 (null). Frame 2's `bakeOrder` still lists 1–4 first, since they are still 'missing'. Re-asking them counts `baked++` and spends the whole budget, so keys 5–20 never get asked until 1–4 arrive. Bakes end up serialized in groups of `budget.tiles`, even though the polls cost nothing and `inFlight` already knows those keys are out. What should happen: a re-ask of a key already in `inFlight` should not count against the budget, or keys already in flight should be ordered after unasked ones.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: in-flight polls counted as bakes
- confidence: likely

## Once `trimInFlight` drops an entry, a bake that an edit made stale comes back marked fresh
- where: packages/tiles/src/pyramid.ts:194 (TilePyramid.trimInFlight)
- scenario: more than max(2·workingSet, minCount) bakes are out (for example during a fast pan with an async baker). An edit meets one of the oldest of them, setting `dirtiedAt`. Then `trimInFlight` drops that entry. When the old payload arrives, `arrive` finds no entry and holds it with `stale: false`, so the content from before the edit stays on screen until another edit touches it. What should happen: a forgotten bake should be treated as possibly dirty (held stale), or the trim should not drop entries that an edit has marked.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: line
- cause: edit record dropped with in-flight entry
- confidence: likely

## Far from the origin, `levelFor` caps the level at `exactLevel` and draws blurred tiles instead of going live
- where: packages/tiles/src/scheme.ts:96 (createPlaneScheme levelFor), packages/tiles/src/pyramid.ts:96 (run)
- scenario: the view is about 1e18 units from the origin with tilePx 512 and is zoomed in to level 3. `exactLevel` comes out negative, so `levelFor` answers a coarse level. `run` treats that level as finite and within `maxLevel`, so it draws tiles that each cover a huge stretch of world into 512 texels, which is visibly blurred. What should happen: when the clamp lands below the level the view asked for, the frame should report `live` (or the scheme should say it cannot serve the view), so the content draws live the way it does past `maxLevel`.
- evidence: read
- severity: low
- fix: packages/tiles/src/scheme.ts, packages/tiles/src/pyramid.ts
- size: function
- cause: precision clamp silently lowers resolution
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 3 findings, files read: 5 -->
