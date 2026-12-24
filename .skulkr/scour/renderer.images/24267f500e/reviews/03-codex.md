## Failed image URLs accumulate outside the cache budget
- where: packages/renderer/src/images/imageCache.ts:141 (enforceBudget)
- scenario: An editor previews successive documents containing different dead image URLs. Each failed request leaves an error entry holding its URL indefinitely, and even subsequent successful loads under memory pressure cannot evict any of those entries. Keeping failures suppressed should have a bounded cost as documents come and go.
- evidence: read
- severity: low
- fix:
- size: design
- cause: eviction accounts only for entries with bitmaps
- confidence: sure

## An abandoned SVG decode can delete its replacement
- where: packages/renderer/src/images/imageLoader.ts:40 (decodeVector)
- scenario: Release an SVG while it decodes, then immediately request the same SVG again. If the first decode subsequently rejects, its rejection handler deletes the second decode's map entry. Even if the second decode succeeds, zooming in decodes the SVG again instead of reusing the successful decoded image.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rejection cleanup deletes by URL without checking promise identity
- confidence: sure

## Capping an SVG's first raster changes the image pattern's natural tile size
- where: packages/renderer/src/images/imageCache.ts:187 (startLoad)
- scenario: Use an SVG with declared dimensions 6000 × 4000 as an image pattern with no explicit tile extent. The default loader caps the first bitmap, and the cache records those reduced dimensions as the vector's natural dimensions. The pattern uses that metadata for its repeat interval, so it repeats more often than its declared size calls for and can repeat at different intervals on different texture limits.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageLoader.ts
- size: design
- cause: natural dimensions inferred from a capped bitmap
- confidence: sure

## Reads after an await silently disappear from image read tracking
- where: packages/renderer/src/images/imageReads.ts:15 (imageReadsDuring)
- scenario: A consumer passes an async callback that awaits a document load before reading the document's images. The callback type accepts this and the caller receives its promise, but srcs is already snapshotted and the collector removed before the image reads run. The API should reject async callbacks if collection is synchronous.
- evidence: read
- severity: low
- fix:
- size: design
- cause: generic callback permits promise results in a synchronous collector
- confidence: sure

## Rotating a marker changes its gradient relative to the same head in the renderer
- where: packages/renderer/src/markerCommands.ts:33 (headCommands)
- scenario: Use a custom arrow with a bounds-relative gradient running along its length on a vertical line. The exported markerDrawCommands helper resolves the gradient against the already placed head, so it runs horizontally across the arrow. The renderer resolves the same gradient on the unplaced head and rotates it with the arrow.
- evidence: read
- severity: medium
- fix: packages/renderer/src/index.ts
- size: design
- cause: two public marker command paths resolve head paint in different frames
- confidence: sure

## A zero-sample benchmark crashes after writing an empty result
- where: packages/renderer/src/markerStrokes.bench.ts:66 (sample loop)
- scenario: Run the benchmark with --samples 0 while checking the case filter and output setup. It performs the warm-up and appends a row with no observations, then throws at mid.toFixed. Rejecting the sample count up front would avoid both the exception at reporting time and the invalid result row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sample count is converted without validation
- confidence: sure

## A translucent patch erases underlying paint along its outline
- where: packages/renderer/src/meshPaint/bake.ts:155 (composite)
- scenario: Bake an opaque blue square with a half-transparent red square over part of its interior, placing the upper square's edge on a texel center. Interior overlap composites correctly, but on that edge the blue disappears and the resulting texel becomes translucent red. The seam rule should apply to adjacent patches that share an edge, while an overlay boundary should still composite over the opaque interior beneath it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional replacement for any outline claim
- confidence: sure

## A one-texel mesh bake discards every patch
- where: packages/renderer/src/meshPaint/bake.ts:80 (bakeMesh)
- scenario: Ask the public baker for a 1 × 1 swatch of an opaque red square patch. Both texel coordinates become 0.5 for every vertex, every triangle is discarded as degenerate, and the result is transparent black instead of a red sample.
- evidence: read
- severity: low
- fix:
- size: function
- cause: center-to-center mapping collapses all geometry at size one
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
