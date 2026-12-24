## Released in-flight image patterns leave an unbounded set of source IDs
- where: packages/renderer/src/patterns/resolveImage.ts:39 (sync)
- scenario: A preview draws a succession of image patterns with distinct URLs and releases each source with the public releaseImage API before its decode settles. The release unregisters the texture but emits no image-ready event, and the canceled load returns without emitting when it settles. With no completed loads to run onImageReady, seen retains every abandoned URL even though the images and registry entries have been released.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: function
- cause: observer cleanup depends on a later load notification
- confidence: sure

## A transient canvas allocation failure permanently suppresses the same built-in tile
- where: packages/renderer/src/patterns/resolveSpec.ts:97 (failedHere)
- scenario: A hatch first resolves while the browser cannot allocate a 2D canvas context under resource pressure. Rasterization returns null and the id enters failed. After resources are freed, repainting the same hatch keeps returning null as long as the same OffscreenCanvas constructor is installed and fewer than 256 other failures displace it. A successful canvas allocation is available again, so the hatch should be able to recover.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/rasterizeTile.ts
- size: function
- cause: transient resource failure memoized as a permanent spec failure
- confidence: likely

## Renderer options accept a constructor call with no drawing surface
- where: packages/renderer/src/rendererTypes.ts:92 (WeaselRendererOptions)
- scenario: A caller builds options from width, height, and dpr while its canvas ref is still absent, then passes the options to new WeaselRenderer. All three backend inputs are optional under the declared type, so this compiles and immediately throws in openWebGL. The constructor's input type should require at least one backend input.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/openWebGL.ts
- size: design
- cause: required alternatives modeled as independently optional fields
- confidence: sure

## Picking documentation promises coverage behavior for an alpha threshold
- where: packages/renderer/src/rendererTypes.ts:35 (RenderIdsOptions)
- scenario: A caller follows the 0.5 pixel-center guidance to pick a solid rectangle painted at 25% opacity. Even its fully covered interior pixels return no id because the fragment's output alpha is below 0.5. The guidance should qualify the coverage example for opaque paint and explain that the threshold also rejects translucent interiors.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: final fragment alpha described as geometric coverage
- confidence: sure

## Reviving an unregistered built-in tile discards its still-cached bitmap
- where: packages/renderer/src/patterns/resolveSpec.ts:143 (revive)
- scenario: Resolve a hatch, retain its handle in a draw command, and unregister it with the public unregisterTexture API. The tile still has a live bitmap in cache. The next resolve returns the cached handle without restoring the registry entry, and the next draw rebuilds and closes the live bitmap. If a new canvas cannot be acquired at that point, the draw drops the hatch despite the bitmap having been available for re-registration.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: registry miss treated as bitmap cache miss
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

<!-- done: 5 findings, files read: 9 -->
