# Findings: tiles

## `standInLevels` or `finerLevels` of `Infinity` hangs a frame on the plane scheme
- where: packages/tiles/src/pyramid.ts:255 (ancestorHeld), packages/tiles/src/pyramid.ts:265 (finerHeld)
- scenario: `new TilePyramid({ scheme: createPlaneScheme(), standInLevels: Infinity, … })`, the natural way to say
  "search every level above". On the first frame nothing is held yet, so a missing on-screen tile's `ancestorHeld`
  walks `parentOf`, which on the plane scheme never answers null; `i < levels` is always true, so the
  `i >= levels && levelOf < floorLevel` exit never fires and the loop runs until `z - 1 === z` near -2^53 and then
  forever. `finerLevels: Infinity` likewise recurses four ways without end in `finerHeld`, since `levels - 1` stays
  Infinity. `NaN` for either does the same (`i < NaN` and `i >= NaN` both false). Expected: the search stops at the
  floor level, or the option is validated/clamped up front.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: line
- cause: unbounded option over a scheme whose parent chain never ends
- confidence: sure

## An in-flight bake dropped by `trimInFlight` loses the edit that met it, and its payload lands as fresh
- where: packages/tiles/src/pyramid.ts:179 (trimInFlight), packages/tiles/src/pyramid.ts:168 (arrive)
- scenario: an async baker (bake answers null until its job finishes). Panning and zooming leaves more than
  `max(2 * workingSet, minCount)` bakes outstanding, so the oldest entries are forgotten. An edit then meets one of
  those tiles: `dirty()` finds no in-flight entry to mark, and the tile is not in the cache to mark either. When the
  view comes back and `bake(key)` hands over the job's payload, `arrive` finds no entry, puts it with `stale: false`,
  and the pre-edit content stays on screen indefinitely, never rebaked. Expected: a forgotten bake's arrival is
  treated as of unknown age (stale), or trimming keeps entries an edit has since met.
- evidence: read
- severity: low
- size: function
- cause: edit tracking lives only in the bounded in-flight table
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 2 findings, files read: 5 -->
