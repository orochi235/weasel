## Releasing image patterns leaves their source strings in the renderer
- where: packages/renderer/src/patterns/resolveImage.ts:34 (sync)
- scenario: Open a document with many embedded data-URI image fills, draw them, then close the document and call `releaseImage` for its sources. The image cache drops the bitmaps and unregisters the textures, but release emits no image-ready event. The module-level `seen` set retains every full data URI until an unrelated image load or retry settles, which can be indefinitely after closing the document.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: function
- cause: tracking is pruned only on image-ready notification
- confidence: sure

## Subpixel chunks lose most of their requested coverage
- where: packages/renderer/src/patterns/tileGeometry.ts:85 (tileGeometry)
- scenario: Use `chunks` for fine grain with a 48-pixel tile, density 0.35 and chunk size 0.25. The documented density formula asks for 12,902 chunks, comfortably within MAX_CHUNKS, but the one-chunk-per-pixel cap cuts this to 2,304. Subpixel ellipses cover only fractions of pixels, so the result is much sparser than the same density at a one-pixel chunk size. The vector tile loses the same coverage.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/tileGeometry.test.ts
- size: line
- cause: pixel-count cap assumes a chunk covers a full pixel
- confidence: sure

## Stroke property tests never generate asymmetric per-anchor widths
- where: packages/renderer/src/pbt.fixture.ts:117 (stroke)
- scenario: `paintedBounds.pbt.test.ts` compares stroke bounds with tessellated ribbon vertices across generated paths and transforms. The shared stroke arbitrary generates only scalar entries in `vertexWidths`. A pressure stroke carrying `[{ left: 2, right: 8 }, { left: 4, right: 1 }]` exercises independent edges, including under the reflections this test already generates. The property can pass every run even if bounds undercount one of those edges.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintedBounds.pbt.test.ts
- size: function
- cause: the width arbitrary omits the sided variant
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

<!-- done: 3 findings, files read: 9 -->
