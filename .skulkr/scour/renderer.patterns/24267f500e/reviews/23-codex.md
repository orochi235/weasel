## Resetting the tile cache can leave rebuilt tiles registered
- where: packages/renderer/src/patterns/resolveSpec.ts:91 (_resetPatternSpecCacheForTests)
- scenario: Keep a texture-registry subscriber of the kind already used by resolveSpec.test.ts, which calls getTexture for a held tile whenever its id disappears. Resetting the cache evicts that tile and synchronously notifies the subscriber, which rebuilds the tile. The reset only walks the original key snapshot once, so the replacement survives the reset with its bitmap open.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/resolveSpec.test.ts
- size: function
- cause: reset allows revival during eviction
- confidence: sure

## An image-ready subscriber can render before its retained image pattern becomes ready
- where: packages/renderer/src/patterns/resolveImage.ts:38 (sync)
- scenario: A draw-on-demand consumer subscribes to subscribeImageReady before its first render and renders synchronously in the callback. Its first frame retains a group with a loading image pattern. When the image decodes, the earlier consumer callback renders while the texture registry still has its old version, so the group composites the blank retained pixels. The later onImageReady callback registers the bitmap, but the consumer has already spent the only redraw notification for that load.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts, packages/renderer/src/images/imageReady.ts, packages/renderer/src/patterns/resolveImage.test.ts
- size: design
- cause: texture publication shares the public notification queue
- confidence: sure

## Large translucent chunks lose opacity when copies are replaced by one rectangle
- where: packages/renderer/src/patterns/tileGeometry.ts:113 (tileGeometry)
- scenario: Resolve a chunks tile with size 4, chunkSize 24, density 36, and rgba(0,0,0,0.5). The count is one and the ellipse's smaller radius is at least 6, so at its center the original and its immediate periodic neighbors overlap. The shortcut emits one rectangle with alpha 0.5, although stacking the periodic copies produces at least 0.875 there. The optimization changes the alpha even though the individual copies still cover the point.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/tileGeometry.test.ts
- size: function
- cause: full tile coverage treated as opaque coverage
- confidence: sure

## Reflecting a conic gradient keeps its color sweep in the original direction
- where: packages/renderer/src/placedPaintThrough.ts:44 (placedPaintThrough)
- scenario: Reflect a local conic gradient with red at offset 0 and blue at offset 1 about the x-axis. The original quarter-turn ray moves to the three-quarter-turn ray, where the transformed paint should give the original quarter-turn color. The helper maps the center and start ray, then keeps the original stop direction, so the reflected ray gets the three-quarter-turn color. This mirror can be represented by reversing the stops and reflecting their offsets.
- evidence: read
- severity: medium
- fix: packages/renderer/src/placedPaintThrough.test.ts
- size: function
- cause: reflection changes the start ray without reversing the sweep
- confidence: sure

## A tile-ready redraw can replace the active frame's span statistics
- where: packages/renderer/src/patterns/resolveSpec.ts:196 (build)
- scenario: A retained tile gets a transient failure. A renderer starts a frame with span tracking after the backoff expires but before the timer runs, for example after the main thread was busy. Computing its retain stamp retries the tile and emits subscribeTileReady synchronously. A subscriber that calls render on that renderer without spans replaces this.stats during the outer frame. The outer frame then fills its own detached spans array and updates totals on the nested frame's stats object, so lastFrameStats reports no spans for the frame just drawn.
- evidence: read
- severity: low
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/patterns/resolveSpec.test.ts
- size: function
- cause: synchronous ready notification reenters render
- confidence: sure

## The shared stroke arbitrary never exercises trim or dash phase
- where: packages/renderer/src/pbt.fixture.ts:131 (stroke)
- scenario: The painted-bounds properties use this arbitrary to represent strokes the renderer tessellates. A documented dashed stroke with dashOffset 3 or a line with trim stopping halfway is never generated because neither field appears in the record. Those cases are excluded from the claimed general stroke coverage even when WEASEL_PBT_RUNS raises the sample count.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintedBounds.pbt.test.ts
- size: function
- cause: arbitrary omits supported stroke geometry fields
- confidence: sure

## Files read

packages/renderer/src/patterns/rasterizeTile.ts
packages/renderer/src/patterns/resolveImage.ts
packages/renderer/src/patterns/resolveSpec.ts
packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
packages/renderer/src/patterns/tileGeometry.ts
packages/renderer/src/pbt.fixture.ts
packages/renderer/src/placedPaintThrough.ts
packages/renderer/src/readPixels.ts
packages/renderer/src/rendererParts.ts
packages/renderer/src/rendererTypes.ts

<!-- done: 6 findings, files read: 10 -->
