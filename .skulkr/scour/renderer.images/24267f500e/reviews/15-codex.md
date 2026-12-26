## A sharper SVG request can replace the current raster with a smaller bitmap
- where: packages/renderer/src/images/imageCache.ts:192 (maybeReraster)
- scenario: A custom SVG loader initially returns a 512×512 bitmap and falls back to an available 256×256 preview when an export asks for 1024×1024. The cache installs the 256×256 preview and drops the 512×512 raster, so the original canvas also loses detail. Keep the better raster when a growth request returns a smaller one.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/vectorRaster.ts
- size: function
- cause: unconditional replacement on size-mismatched success
- confidence: sure

## Releasing or replacing an in-flight image leaves existing waiters tied to the abandoned loader
- where: packages/renderer/src/images/imageCache.ts:302 (imageLoadsSettled)
- scenario: An export waits for a worker image loader whose request has stalled. The host delivers a replacement bitmap through adoptBitmapSrc, or releases the source and reads it again successfully. The cache updates and notifies subscribers, but the export still waits for the abandoned request even though that request can no longer affect rendering.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: waiters track loader promises instead of cache-entry settlement
- confidence: sure

## Marker command generation passes an unresolved width to custom marker geometry
- where: packages/renderer/src/markerCommands.ts:117 (placedMarkerCommands)
- scenario: A command builder calls markerDrawCommands with a stroke whose width is { px: 6 } and a resolved strokeWidth of 3. A registered marker whose path scales geometry using the numeric ctx.stroke.width promised by MarkerCtx receives the original object. The same stroke passed through markerHeads gives the marker a numeric 3.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: original stroke forwarded despite a separate resolved width
- confidence: sure

## A narrow mesh patch can disappear between bake samples
- where: packages/renderer/src/meshPaint/bake.ts:112 (bakeMesh)
- scenario: Bake opaque mesh stops at offsets 0, 0.499, 0.501 and 1, with duplicate stops at the two interior offsets to make a solid contrasting stripe. At the default 256 texels, the stripe maps to x=127.745 through 128.255, between centers 127.5 and 128.5. No triangle in the stripe paints a texel, so magnifying the baked bitmap cannot show the stripe.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/patchRaster.ts
- size: design
- cause: center-only coverage sampling
- confidence: sure

## Budget eviction can discard a replacement adopted during an eviction callback
- where: packages/renderer/src/images/imageCache.ts:112 (enforceBudget)
- scenario: A budget pass queues idle images A and B. Evicting A unregisters its pattern texture and synchronously notifies textureRegistry subscribers. A subscriber adopts a fresh bitmap for B, such as a replacement from another realm that it already has on hand. The outer pass then visits the stale tuple for B, debits the old bitmap, and calls forget(B), which drops the fresh entry despite its recent read and its own budget pass.
- evidence: read
- severity: low
- fix:
- size: function
- cause: eviction candidates survive synchronous registry callbacks without revalidation
- confidence: sure

## A mesh collapsed to a diagonal line still claims paint bounds
- where: packages/renderer/src/meshPaint/bake.ts:62 (meshBounds)
- scenario: A mesh editor collapses a patch to a diagonal line by placing all control points on that line. Its axis-aligned box has both positive width and height and is treated as drawable, but every tessellated triangle has zero area. A bake with only that patch returns a transparent bitmap, and a bake with another valid patch wastes part of its resolution on the collapsed one. Bounds should only include patches that can paint.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounding-box extent used as a proxy for drawable area
- confidence: sure

## Files read

packages/renderer/src/images/imageCache.ts
packages/renderer/src/images/imageLoader.ts
packages/renderer/src/images/imageReads.ts
packages/renderer/src/images/imageTypes.ts
packages/renderer/src/images/vectorRaster.ts
packages/renderer/src/index.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 6 findings, files read: 11 -->
