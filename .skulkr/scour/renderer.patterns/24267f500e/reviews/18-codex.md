## A retained tile can stay blank after its pending retry is evicted
- where: packages/renderer/src/patterns/resolveSpec.ts:141 (build)
- scenario: A valid tile receives a handle after its 2D context is temporarily refused. A retained group draws with that handle and caches a blank surface. Resolving 256 distinct zero-size specs under the same OffscreenCanvas constructor evicts the valid tile's failed entry. When the context becomes available again, retryFailedTiles sees only permanent failures and publishes no texture change. Repeated renders of the same retained group can keep compositing the blank surface without looking up the valid handle again.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: permanent failures can evict the only retry record for a live handle
- confidence: sure

## Reusing a bitmap can leave an image pattern at its old natural extent
- where: packages/renderer/src/patterns/resolveImage.ts:51 (place)
- scenario: A render worker's image loader returns a 64×32 bitmap with a declared natural size of 128×64 for a bitmap name minted by the page. A consumer subsequently adopts the same bitmap under the same name with adoptBitmapSrc, which replaces the cache entry with one whose natural extent is 64×32. An image pattern omitting width and height keeps repeating at 128×64 because place skips the texture entry update, even though imageNaturalSize now reports 64×32.
- evidence: read
- severity: low
- fix:
- size: function
- cause: texture synchronization checks bitmap identity alone
- confidence: sure

## A synchronous texture subscriber can keep an overfull tile cache evicting recursively
- where: packages/renderer/src/patterns/resolveSpec.ts:149 (build)
- scenario: A pattern gallery keeps 257 handles and uses textureRegistry.subscribe to refresh previews through getTexture. When inserting the 257th tile, build notifies the subscriber before trimming the cache. A refresh that looks up a missing tile revives it, and trimming unregisters another one and synchronously announces that eviction. As long as the subscriber refreshes the same 257 previews, each eviction makes another handle missing and each revival enters another notification before the current one returns. A single update can run out of stack instead of completing with bounded eviction work.
- evidence: read
- severity: low
- fix:
- size: design
- cause: synchronous registry notifications expose intermediate eviction state
- confidence: sure

## An async tile callback resolves to a bitmap before it draws
- where: packages/renderer/src/patterns/rasterizeTile.ts:26 (tryRasterizeTile)
- scenario: A createTilePattern caller supplies an async draw callback that awaits createImageBitmap and then draws the resulting image into the tile. The TilePatternOptions void callback type accepts it. Rasterization transfers the canvas before the awaited draw, so the registered tile stays blank. The synchronous factory's callback contract should reject a callback that returns a promise.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/index.ts
- size: design
- cause: void callback accepts asynchronous draws
- confidence: sure

## Mapping a conic gradient can leave its seam pointing in the wrong direction
- where: packages/renderer/src/placedPaintThrough.ts:44 (placedPaintThrough)
- scenario: A local conic gradient starts at pi/4 and has different colors at offsets zero and one. Bake a mirror across the x-axis into the outline. The center is mapped, but the added angle is zero, leaving the visible seam at pi/4 instead of moving it to -pi/4. The start ray can be mapped exactly even when the returned gradient keeps its original sweep direction.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: angle conversion uses only the transformed x-axis
- confidence: sure

## Mapping geometry also moves paints anchored to the screen or bounds
- where: packages/renderer/src/placedPaintThrough.ts:18 (placedPaintThrough)
- scenario: A caller uses the exported helper to translate geometry by 30 units with a screen-unit hatch or a bounds-unit linear gradient. The helper adds 30 to the pattern origin or the gradient's fractional endpoints while preserving the original units. The hatch scrolls with the geometry and the gradient's endpoints are shifted by 30 bounding-box widths. Both paints are already anchored in their own space and their coordinates should pass through unchanged under the helper's documented contract.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/paintThroughMatrix.ts
- size: function
- cause: transform dispatch checks paint kind without checking coordinate space
- confidence: sure

## Solid wide hatches retain translucent seams between overlapping strokes
- where: packages/renderer/src/patterns/tileGeometry.ts:176 (diagonals)
- scenario: A hatch with size 5, lineWidth 3.6, and opaque red has parallel centerlines spaced 5/sqrt(2) apart. Its strokes overlap and cover the whole plane. The geometry still returns separate lines because no single line covers the whole tile. At pixels across the joins, separately antialiased strokes each draw partial coverage, and source-over combines those coverages to less than full opacity. This can leave a visible repeating seam in a hatch whose geometry has no gaps.
- evidence: read
- severity: low
- fix:
- size: line
- cause: solid-fill shortcut checks single-stroke coverage instead of the union
- confidence: likely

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

<!-- done: 7 findings, files read: 10 -->
