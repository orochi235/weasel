# Findings: tiles

## A non-finite `standInLevels` makes `drawsFor` hang on the plane scheme when no ancestor is held
- where: packages/tiles/src/pyramid.ts:268 (ancestorHeld)
- scenario: a caller passes `standInLevels: Infinity`, meaning "search every level above". The option's doc gives no upper bound, so this is a natural value. The view then lands on a tile with no held ancestor: a first frame before the floor has baked, an empty `floor()`, or a spot outside the floor's bounds. `ancestorHeld` exits only when `parentOf` returns null or when `i >= levels`. The plane scheme's `parentOf` never returns null: z just keeps going down. With `levels = Infinity`, `i >= levels` is never true, so the loop never ends and `run` hangs the frame. `standInLevels: NaN` hangs the same way, since `i >= NaN` is always false. Expected: the search ends when the levels run out, or once it passes the floor's level whatever `levels` is.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts, packages/tiles/src/scheme.ts
- size: line
- cause: the loop's only exits are a null parent, which the plane scheme never returns, or reaching `levels`, which is never reached when `levels` is non-finite
- confidence: sure

## `planeFloor` returns no floor for point-sized bounds, so nothing can ever stand in
- where: packages/tiles/src/scheme.ts:145 (planeFloor)
- scenario: content whose bounds are a single point: one dot, or a scene holding one zero-size node, gives `bounds = [5, 5, 5, 5]`. Then `span = 0`, `!(span > 0)` is true, and the function returns `[]`. The pyramid gets an empty floor, `floorLevel` becomes `Infinity`, and a missing tile has a stand-in only within `standInLevels`. The function already widens a zero-length side for a line, a quarter tile or two ulps, in the lines just below. A point should get the same treatment: pick a level and widen both sides, rather than get no floor at all.
- evidence: read
- severity: low
- size: function
- cause: the zero-span early return runs before the degenerate-side widening that would handle it
- confidence: sure

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 2 findings, files read: 5 -->
