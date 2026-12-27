## Evicting an unrelated failed tile can strand a retained fill
- where: packages/renderer/src/patterns/resolveSpec.ts:143 (build)
- scenario: A retained group is drawn while the 2D context is temporarily unavailable, so its tile handle draws nothing. Resolve 256 other distinct tile specs without successfully registering any textures. The original failure falls out of the retry map. When 2D contexts recover, retries no longer visit the original handle. If the other specs are permanently invalid, they publish no registry change either, so the retained group keeps compositing its blank surface and never looks the handle up again. Recovery should invalidate that retained surface so its tile can appear.
- evidence: read
- severity: low
- fix: packages/renderer/src/textures/registerTexture.ts
- size: design
- cause: bounded retry cache doubles as the record of pending retained paint
- confidence: likely

## A texture registry subscriber can make tile eviction recurse through the cache
- where: packages/renderer/src/patterns/resolveSpec.ts:149 (build)
- scenario: An inspector keeps handles for 257 distinct built-in swatches and subscribes to the texture registry to refresh their previews. Its callback asks getTexture for any of those handles missing from the registry. After the 257th texture is published, evict deletes and unregisters the oldest entry. The synchronous callback rebuilds that entry and starts another eviction at size 257, which triggers the same callback for the next missing swatch. The cycle burns through the call stack instead of completing the registry refresh and enforcing the cache bound.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textures/registerTexture.ts
- size: design
- cause: cache eviction publishes a revivable miss during synchronous notification
- confidence: sure

## Image tiles keep their old repeat size when the cache changes size metadata on the same bitmap
- where: packages/renderer/src/patterns/resolveImage.ts:51 (place)
- scenario: A custom loader supplies a foreign bitmap source with a 128×128 bitmap and a declared natural size of 64×64. Draw it as an image pattern without an explicit extent, then pass the same bitmap to adoptBitmapSrc, which replaces the loader entry with a plain bitmap entry whose natural size is 128×128. The cache announces the replacement, but place compares only bitmap identity and leaves the registered tile repeating every 64 units. The tile should follow the natural size of the current cache entry.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/resolveImage.ts
- size: function
- cause: registry update checks source identity alone
- confidence: sure

## Transforming a paint directly also transforms screen- and bounds-relative coordinates
- where: packages/renderer/src/placedPaintThrough.ts:21 (placedPaintThrough)
- scenario: A caller uses the exported helper with a translation of 100 units while baking a shape that has a screen-unit linear gradient from x=0 to x=40. The helper translates the gradient to x=100 through x=140 even though its units still anchor it to the viewport. A bounds-relative gradient also gets the translation applied to its fractions. The helper's contract only maps world- and local-unit geometry. The SVG wrapper separately dispatches by units.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/paintThroughMatrix.ts
- size: function
- cause: transform dispatch tests the paint kind but ignores its coordinate units
- confidence: sure

## The polyline arbitrary can emit an initial zero-length segment
- where: packages/renderer/src/pbt.fixture.ts:98 (polygonPath)
- scenario: fast-check can generate the distinct points (0,0) and (1,0), an explicit origin of (100,100), and implicitStart=true. The neighbor filter accepts the pair. PathBuilder inserts a move to the path's own (0,0) before the first line when a storage origin is set, so the first segment goes from (0,0) to (0,0). The generator's promised distinct-neighbor coverage does not hold for the emitted path.
- evidence: read
- severity: low
- fix: packages/renderer/src/pbt.fixture.ts
- size: function
- cause: duplicate check omits the inserted starting point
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

<!-- done: 5 findings, files read: 10 -->
