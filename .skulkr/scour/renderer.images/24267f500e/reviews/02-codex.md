## An older SVG decode failure evicts its replacement
- where: packages/renderer/src/images/imageLoader.ts:45 (decodeVector)
- scenario: Release an SVG while it is decoding, then read the same URL again. If the abandoned decode rejects after the replacement has started, it removes the replacement's promise. The replacement can successfully paint, but its next size bucket decodes the SVG again instead of reusing the decoded element.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/imageLoader.ts
- size: line
- cause: unguarded deletion by a stale promise
- confidence: sure

## Direct SVG loads leave decoded elements cached outside the bitmap budget
- where: packages/renderer/src/images/imageLoader.ts:40 (decodeVector)
- scenario: A caller uses the exported loadImageBitmap to make thumbnails for successive SVG URLs and closes each returned bitmap after use. The module still holds every decoded HTMLImageElement and its URL through decodedVectors. These direct loads never add imageCache entries, so its budget passes cannot reclaim them.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageLoader.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: decoded-element lifetime exceeds direct load ownership
- confidence: sure

## Reused bitmaps are charged once per URL
- where: packages/renderer/src/images/imageCache.ts:143 (enforceBudget)
- scenario: An installed loader returns one shared fallback bitmap for many URLs, a case bitmapHolds explicitly supports. The budget counts its full RGBA allocation for every alias, then subtracts that allocation when dropping an alias even if the bitmap stays owned. This can evict unrelated inactive images while the actual resident bitmaps fit.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/imageCache.ts
- size: function
- cause: budget counts entries instead of bitmap identities
- confidence: sure

## The marker command helpers orient the same head's paint differently
- where: packages/renderer/src/markerCommands.ts:36 (headCommands)
- scenario: Build a diagonal arrow with an explicit gradient fill in head bounds. The exported markerDrawCommands resolves the gradient after the head has been rotated into its axis-aligned placed bounds, so the gradient stays axis-aligned. The live renderer and placedMarkerCommands resolve against the unplaced head and rotate its paint with its geometry.
- evidence: read
- severity: medium
- fix: packages/renderer/src/markerCommands.ts, packages/renderer/src/index.ts
- size: design
- cause: paint resolved in different coordinate frames
- confidence: sure

## A translucent mesh patch cuts into underlying color along its outline
- where: packages/renderer/src/meshPaint/bake.ts:162 (composite)
- scenario: Bake an opaque blue square followed by a smaller half-transparent red square with an edge aligned to texel centers in the blue square's interior. Along that edge the bake makes half-transparent red texels and discards the blue. Source-over should leave opaque red-blue texels, as it does immediately inside the edge. Suppressing a double claim at a shared boundary also suppresses compositing over the interior of an unrelated patch.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: function
- cause: upper outline claim treated as a shared edge without checking lower coverage
- confidence: sure

## An async image-read callback silently loses reads after the first await
- where: packages/renderer/src/images/imageReads.ts:15 (imageReadsDuring)
- scenario: Pass an async callback that waits for imageLoadsSettled and then reads the bitmap it needs for export. The callback typechecks, but imageReadsDuring removes its collector when the callback returns its promise, so the resulting srcs omits the bitmap read after the wait. The synchronous collector's signature should reject async callbacks if it only supports synchronous reads.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/imageReads.ts
- size: design
- cause: callback return type allows a promise in a synchronous collection scope
- confidence: sure

## The previous-image field omits the failed-replacement behavior
- where: packages/renderer/src/images/imageCache.ts:33 (ImageNodeData)
- scenario: Swap a ready image to a URL that fails to decode. The field says the previous source is drawn while the new source decodes and is read only once it has decoded, without specifying which image it means or the terminal failure case. In imagePainter, previousBitmap checks that the previous image is ready and immediately stops showing it when the new image errors, even though the replacement never decoded.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/imageCache.ts
- size: line
- cause: fallback documentation omits the error transition
- confidence: sure

## Failure at one SVG scale blocks distinct larger scales
- where: packages/renderer/src/images/imageCache.ts:224 (maybeReraster)
- scenario: A custom SVG loader produces the initial raster but rejects a 2× raster during a transient failure. The user zooms enough to request 4× after the loader recovers. The failed 2× bucket suppresses the 4× request before the loader sees it, so the image remains stuck at the original raster. The rejection handler describes giving up only on the failed scale.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: line
- cause: failed growth bucket used as an upper bound
- confidence: sure

## Files read

packages/renderer/src/images/imageCache.ts
packages/renderer/src/images/imageLoader.ts
packages/renderer/src/images/imageReads.ts
packages/renderer/src/index.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 8 findings, files read: 9 -->
