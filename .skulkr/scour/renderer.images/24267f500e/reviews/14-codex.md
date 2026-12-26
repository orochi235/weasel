## Releasing or replacing an image leaves existing settlement waiters blocked on the abandoned load
- where: packages/renderer/src/images/imageCache.ts:302 (imageLoadsSettled)
- scenario: A worker starts a slow image load and a caller waits on that source. A replacement arrives through adoptBitmapSrc, or the source is released. A new caller now sees no pending load, but the existing waiter still waits for the discarded loader promise even though it can no longer affect what is drawn.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: waiters track loader completion instead of cache entry settlement
- confidence: sure

## A stalled image load accumulates close callbacks for every subsequently discarded bitmap
- where: packages/renderer/src/images/imageCache.ts:153 (startLoad)
- scenario: One custom loader request remains pending in a worker. The worker keeps adopting individual frame bitmaps under a remote name, replacing the old frame each time. Each replacement adds a close callback to that unrelated load's set. The bitmap references are weak, but the callbacks and weak reference objects accumulate even for collected bitmaps. Releasing the stalled source leaves its load bookkeeping active.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/bitmapHolds.ts
- size: design
- cause: global pending loads retain per-bitmap cleanup callbacks
- confidence: sure

## A pass-through loader changes the natural tile size of a large SVG
- where: packages/renderer/src/images/imageCache.ts:143 (loadInitial)
- scenario: Use a 6000×1000 SVG as a repeating pattern with no explicit tile extent on a renderer with a 4096px texture limit. The default cache path keeps its declared 6000×1000 natural size. Install a loader that handles app-specific sources and delegates this SVG to loadImageBitmap. The same SVG now repeats at the capped first raster's dimensions because the custom-loader path treats those as its natural size.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageLoader.ts, packages/renderer/src/images/vectorRaster.ts
- size: design
- cause: loader delegation discards intrinsic vector dimensions
- confidence: sure

## Placed marker commands hand custom heads unresolved stroke widths
- where: packages/renderer/src/markerCommands.ts:117 (placedMarkerCommands)
- scenario: A registered head uses the resolved width in MarkerCtx to choose its geometry. Call the public helper with a stroke of width { px: 6 } and strokeWidth 3. Placement uses 3, but the head's callback sees the original width object. The equivalent markerHeads call passes the numeric width, as MarkerCtx promises.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: raw stroke passed to the marker shape callback
- confidence: sure

## Collapsed mesh patches enlarge the bake box despite drawing no pixels
- where: packages/renderer/src/meshPaint/bake.ts:62 (meshBounds)
- scenario: A mesh contains a valid square patch and an adjacent patch whose control points have been collapsed onto a long straight diagonal during editing. The diagonal has nonzero width and height in its bounding box, but its triangles cover no area. It still contributes its entire box to the bake, reducing the square's share of texels. A diagonal-only mesh also yields a transparent bake instead of the documented null for a mesh that draws no patches.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/surface.ts
- size: function
- cause: structural validity treated as drawable area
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

<!-- done: 5 findings, files read: 11 -->
