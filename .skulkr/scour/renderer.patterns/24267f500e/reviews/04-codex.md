## A small image node can make a full-size SVG pattern blurry
- where: packages/renderer/src/patterns/resolveImage.ts:29 (sync)
- scenario: Use a 256×256 SVG as an image pattern with its natural extent and also draw that source in a 16×16 image node. The image node can shrink the shared raster to 16×16. The pattern still repeats every 256 pixels, but it now stretches that smaller bitmap across each tile. Its lookup never requests a raster suitable for the pattern, so the loss of detail persists even after the small node is removed.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts, packages/renderer/src/draw/paintBind.ts, packages/renderer/src/draw/patternBatch.ts
- size: design
- cause: pattern lookup shares the image raster without declaring its resolution needs
- confidence: sure

## The pattern test reset leaves registered tiles and bitmaps behind
- where: packages/renderer/src/patterns/resolveSpec.ts:68 (_resetPatternSpecCacheForTests)
- scenario: Resolve a tile with a real canvas and call the reset helper between test cases. The original registry entry stays live and the reset discards the bitmap reference that eviction would close. An old handle can still draw from the original registry entry without revival, and repeated resets with distinct specs can accumulate entries outside the tile cache limit. Reset should dispose of the tiles it owns.
- evidence: read
- severity: low
- size: line
- cause: clearing the cache bypasses eviction
- confidence: sure

## Translucent dot patterns lose their overlap when the radius reaches the tile diagonal
- where: packages/renderer/src/patterns/tileGeometry.ts:77 (tileGeometry)
- scenario: Use 50%-alpha black dots with a six-pixel tile. At radius 4, adjacent dots overlap and produce 75% alpha around each edge midpoint. Increasing the radius to 4.25 replaces all circles with one 50%-alpha rectangle, making those pixels lighter even though the dots grew. Where neighboring dots overlap, their combined alpha should remain.
- evidence: read
- severity: medium
- size: function
- cause: full coverage treated as equivalent to one paint operation
- confidence: sure

## Thick translucent hatches omit diagonals that reach into the tile
- where: packages/renderer/src/patterns/tileGeometry.ts:141 (forwardDiagonals)
- scenario: Use a five-pixel hatch tile with a 16-pixel line width and 50%-alpha black. The repeated slash centered on x+y=-5 still covers points just inside the top-left corner, since its perpendicular distance is under eight pixels. The tile draws only the lines centered on x+y=0, 5 and 10, so it undercounts overlaps and shows a different alpha from the repeated hatch. The backward hatch has the same fixed three-line limit.
- evidence: read
- severity: low
- size: function
- cause: diagonal copies restricted to immediate neighbors
- confidence: sure

## A positive infinite size bypasses the rasterizer's invalid-size check for built-in tiles
- where: packages/renderer/src/patterns/tileGeometry.ts:30 (tileSize)
- scenario: A computed tile size becomes Infinity after division by a zero scale. Passing it directly to createTilePattern returns null because rasterizeTile checks finiteness, but supplying it to resolvePatternSpec or a built-in factory turns it into 2048 first and allocates a maximum-size bitmap. The same invalid size should be rejected before clamping.
- evidence: read
- severity: low
- fix: packages/svg/src/patterns.ts
- size: line
- cause: clamping hides a nonfinite input
- confidence: sure

## Subpixel chunks saturate well before the requested density
- where: packages/renderer/src/patterns/tileGeometry.ts:91 (tileGeometry)
- scenario: On a 48-pixel tile with chunkSize 0.25, densities 0.1 and 0.35 request about 3,686 and 12,902 chunks respectively under the factory's documented density formula. Both produce the exact same 2,304 seeded chunks. More than one subpixel mark can contribute coverage to a pixel, so the tile-area cap discards meaningful density changes even though both counts are well below MAX_CHUNKS.
- evidence: read
- severity: low
- size: line
- cause: a one-chunk-per-pixel cap on subpixel geometry
- confidence: sure

## An older fake canvas can write into the newest canvas's call log
- where: packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts:62 (FakeOffscreenCanvas constructor)
- scenario: Create two fake canvases through one installation and keep both contexts. Draw on the older context after creating the newer one. The older call shows up in state.calls, which promises calls from the most recent canvas only. A test comparing two canvases can therefore attribute a draw to the wrong one.
- evidence: read
- severity: low
- size: line
- cause: all fake contexts share one mutable call array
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

<!-- done: 7 findings, files read: 9 -->
