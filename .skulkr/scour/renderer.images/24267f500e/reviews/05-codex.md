## Failed image sources stay in the cache indefinitely
- where: packages/renderer/src/images/imageCache.ts:196 (startLoad)
- scenario: An editor opens successive documents containing different broken image URLs. Each failure leaves its URL and error entry in the global cache, and the budget never evicts errors because it only considers entries with bitmaps. The negative cache should suppress repeated loads while bounding retained failures.
- evidence: read
- severity: medium
- size: design
- cause: decoded-byte budget excludes negative entries
- confidence: sure

## An abandoned SVG decode can delete its replacement
- where: packages/renderer/src/images/imageLoader.ts:45 (decodeVector)
- scenario: A caller releases an SVG while its first decode is pending and requests the same source again. If the abandoned decode rejects, its cleanup deletes the newer decode from the map, so a later resize decodes the SVG again even when the replacement already succeeded.
- evidence: read
- severity: low
- size: line
- cause: rejection cleanup ignores promise identity
- confidence: sure

## Image read tracking silently drops reads after an await
- where: packages/renderer/src/images/imageReads.ts:19 (imageReadsDuring)
- scenario: A caller passes an async callback that awaits document preparation and then calls getImageBitmap. The declared generic accepts it, and awaiting the returned value succeeds, but srcs stays empty because the collector was removed before the callback resumed. The API should either reject async callbacks in its type or track their reads through completion.
- evidence: read
- severity: low
- size: design
- cause: unconstrained callback type with a synchronous collection window
- confidence: sure

## Marker commands disagree on the orientation of a marker's own gradient
- where: packages/renderer/src/markerCommands.ts:36 (headCommands)
- scenario: Give an arrowhead its own bounds-relative horizontal gradient and place it on a vertical line. markerDrawCommands resolves the gradient against the already-placed head's axis-aligned box, so the gradient stays horizontal. placedMarkerCommands resolves the same gradient before placing the head and rotates it with the arrow, matching the renderer's marker paint frame.
- evidence: read
- severity: medium
- size: function
- cause: own paint resolved in the placed frame
- confidence: sure

## A one-texel mesh bake loses all its color
- where: packages/renderer/src/meshPaint/bake.ts:94 (bakeMesh)
- scenario: A caller requests a 1×1 bake of an opaque solid-red square. The size-minus-one transform puts all vertices at the same point, every triangle is discarded, and the sole output texel is transparent instead of red.
- evidence: read
- severity: low
- size: function
- cause: texel-center mapping degenerates at size one
- confidence: sure

## A translucent patch edge punches a hole in an overlapping opaque patch
- where: packages/renderer/src/meshPaint/bake.ts:162 (composite)
- scenario: Bake an opaque green square and then a half-transparent red square wholly inside it, with the inner square's edges aligned to texel centers. Interior texels of the red square blend over the green and remain opaque, but boundary texels replace it and become half-transparent. Source-over should preserve the opaque backing there, while the shared-edge exception should only apply to adjacent patches.
- evidence: read
- severity: medium
- size: design
- cause: any outline claim is treated as a shared edge
- confidence: sure

## A mesh with only invalid colors returns a successful empty bake
- where: packages/renderer/src/meshPaint/bake.ts:135 (bakeMesh)
- scenario: Pass a geometrically valid square with one unparseable color string and no other patches. The only patch is skipped and the function returns a transparent bitmap, although its documented result when no patch is drawable is null.
- evidence: read
- severity: low
- size: function
- cause: success depends on geometric bounds alone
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

<!-- done: 7 findings, files read: 9 -->
