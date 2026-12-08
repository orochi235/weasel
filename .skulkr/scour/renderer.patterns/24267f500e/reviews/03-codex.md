## Translucent dots abruptly lose overlap when the central dot covers the tile
- where: packages/renderer/src/patterns/tileGeometry.ts:77 (tileGeometry)
- scenario: A size-6 dot grid with radius 4.25 and rgba(0,0,0,0.5) draws a uniformly half-transparent tile. At a tile edge midpoint the central dot and its neighbor both cover the point, which should accumulate alpha to 0.75 just as the copies do at radius 4.24.
- evidence: read
- severity: medium
- fix: packages/renderer/src/patterns/tileGeometry.test.ts
- size: function
- cause: full coverage treated as equivalent to a single translucent fill
- confidence: sure

## Test cache reset leaves its registered textures behind
- where: packages/renderer/src/patterns/resolveSpec.ts:69 (_resetPatternSpecCacheForTests)
- scenario: Resolve a tile, reset the pattern cache, and look up the old id. The registry still supplies the old bitmap, and subsequent pattern-cache eviction cannot release that entry because the reset removed its tracking record. Rebuilding the same id after reset also misses the old bitmap's close.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/resolveSpec.test.ts
- size: line
- cause: reset clears bookkeeping without going through eviction
- confidence: sure

## Wide translucent hatch strokes make a seam at the tile edge
- where: packages/renderer/src/patterns/tileGeometry.ts:141 (forwardDiagonals), packages/renderer/src/patterns/tileGeometry.ts:152 (backwardDiagonals)
- scenario: With size 5 and an 8-pixel half-transparent forward stroke, samples just inside the left and right edges at y=0.5 receive two and three strokes respectively. The stripe on x+y=-5 also reaches the left sample, but only the stripes on x+y=0, 5, and 10 are generated. A repeated hatch should have matching coverage across the edge. The backward hatch has the same fixed-copy limit.
- evidence: read
- severity: medium
- fix: packages/renderer/src/patterns/tileGeometry.test.ts
- size: function
- cause: fixed corner stubs omit farther translated strokes
- confidence: sure

## The fake canvas mixes draws from old contexts into the latest canvas log
- where: packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts:62 (FakeOffscreenCanvas constructor)
- scenario: Construct two fake canvases and then draw through the first canvas's saved context. The draw appears in the second canvas's call log, although the state promises only calls made on the most recent canvas.
- evidence: read
- severity: low
- fix:
- size: line
- cause: every context records into the same mutable array
- confidence: sure

## Tile draw callbacks are typed as receiving a DOM context but receive an offscreen context
- where: packages/renderer/src/patterns/rasterizeTile.ts:21 (rasterizeTile)
- scenario: A caller passes a shared CanvasRenderingContext2D drawing routine that uses drawFocusIfNeeded. It typechecks as a tile draw callback and works on a DOM canvas, but createTilePattern throws because OffscreenCanvasRenderingContext2D lacks that method.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/index.ts, packages/renderer/src/patterns/tileGeometry.ts, packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
- size: design
- cause: cast hides the narrower callback context
- confidence: sure

## Positive infinity produces a capped built-in tile but no custom tile
- where: packages/renderer/src/patterns/rasterizeTile.ts:9 (rasterizeTile), packages/renderer/src/patterns/tileGeometry.ts:30 (tileSize)
- scenario: Resolve a built-in hatch with size Infinity, then request a custom tile at the same size. The built-in path renders at 2048 pixels, but the custom path returns null before drawing. The shared size policy promises to cap sizes beyond 2048, so the two entry points should agree.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/patterns.test.ts
- size: line
- cause: finiteness checked before clamping on only one path
- confidence: sure

## Files read

packages/renderer/src/patterns/rasterizeTile.ts
packages/renderer/src/patterns/resolveImage.ts
packages/renderer/src/patterns/resolveSpec.ts
packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
packages/renderer/src/patterns/tileGeometry.ts
packages/renderer/src/pbt.fixture.ts
packages/renderer/src/readPixels.ts
packages/renderer/src/rendererParts.ts
packages/renderer/src/rendererTypes.ts

<!-- done: 6 findings, files read: 9 -->
