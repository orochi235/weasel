## A paused renderer lets failed image entries accumulate indefinitely
- where: packages/renderer/src/images/failedImages.ts:36 (addFailure)
- scenario: Leave a renderer mounted without drawing new frames and use the shared cache to load a succession of distinct broken URLs, as a headless render can do. The oldest failures stay below the two-frame threshold indefinitely, so the loop stops even when those sources have gone unread through hundreds of subsequent failures. Both the failure index and image cache retain the URLs. Inactive failures should age out while the independent reader continues.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: design
- cause: renderer liveness substitutes for progress by the reader
- confidence: sure

## A smaller texture cap cannot recover from a previously rejected shrink target
- where: packages/renderer/src/images/vectorRaster.ts:175 (rasterTarget)
- scenario: A custom SVG loader initially supplies a 4096-square raster on a renderer that supports it. When drawn at 1024 square it answers the shrink request with a 512-square raster, which is correctly rejected then because it falls short. Open a renderer whose texture limit is 1024 and draw the same SVG at 1024. The held 4096 raster is now unuploadable, and the recorded miss suppresses the only request, even though the 512 raster would now be accepted as a drawable replacement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missed shrink decisions outlive the texture cap used to make them
- confidence: sure

## Releasing a displayed image leaves an idle canvas showing its old pixels
- where: packages/renderer/src/images/imageCache.ts:323 (releaseImage)
- scenario: Draw a plain image in a static SceneCanvas and call releaseImage for its ready URL or its local bitmap name without editing the node. The cache removes the picture and changes the generation, but emits only if it also abandoned an in-flight load. The canvas's image-ready subscription never requests the frame that would reload the URL or replace the retired bitmap name with a placeholder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redraw notification is conditional on abandoning a load
- confidence: sure

## A custom SVG raster matching the requested scale on only one axis bypasses size checks
- where: packages/renderer/src/images/vectorRaster.ts:99 (landVectorRaster)
- scenario: A custom SVG loader declares a natural size of 1000 by 1000 and initially supplies that raster. Under a 4096-side texture limit, the view then requests 2000 by 2000 and the loader supplies an incorrectly proportioned 2000 by 5000 raster. The minimum dimension ratio equals the requested scale, so the cache treats the answer as exact, replaces the uploadable bitmap with one the renderer cannot upload, and can keep accepting the same unusable answer on subsequent reads. The available uploadable raster should win.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the effective scale doubles as an exact-dimensions test
- confidence: sure

## Files read

packages/renderer/src/images/bitmapHolds.ts
packages/renderer/src/images/bitmapNames.ts
packages/renderer/src/images/deferredCloses.ts
packages/renderer/src/images/failedImages.ts
packages/renderer/src/images/imageBudget.ts
packages/renderer/src/images/imageCache.ts
packages/renderer/src/images/imageLoader.ts
packages/renderer/src/images/imageReads.ts
packages/renderer/src/images/imageReady.ts
packages/renderer/src/images/imageTypes.ts
packages/renderer/src/images/openImage.ts
packages/renderer/src/images/vectorRaster.ts

<!-- done: 4 findings, files read: 12 -->
